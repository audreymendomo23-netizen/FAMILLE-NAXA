// Candidate LOYABLE N2 replay adapter. Source tables are read-only; no client input can assert a payment.
import {connect} from '../api/postgres-reference.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const t=v=>lit(v)+'::timestamptz';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
const amount=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const date=v=>new Date(v).toISOString();
export async function importLoyableActivationReference({role,tenantId,opportunityId,asOf}){
 if(!/^n360_native_[a-z0-9_]+$/.test(role)||![tenantId,opportunityId].every(id)||!iso(asOf))throw Error('INVALID_IMPORT_CONTEXT');
 const db=connect(role);
 try{
  await db.query("set statement_timeout='15s'");await db.query("set lock_timeout='10s'");
  // Serialize prior to snapshot creation so replay sees earlier commits.
  await db.query('select pg_advisory_lock(hashtextextended('+lit(JSON.stringify([tenantId,opportunityId]))+',0))');
  await db.query('begin isolation level repeatable read');
  const finish=async value=>{await db.query('commit');return value};
  const b=await db.json("select coalesce((select to_jsonb(b) from naxa360_ref.native_sale_binding b where tenant_id="+lit(tenantId)+" and opportunity_id="+lit(opportunityId)+"),'null'::jsonb)");
  if(!b)return await finish({status:'FORBIDDEN_OR_UNCONFIGURED'});
  const authority=await db.json("select to_json(count(*)=2) from naxa360_ref.source_authority where tenant_id="+lit(tenantId)+" and product_id="+lit(b.product_id)+" and source_system="+lit(b.source_system)+" and schema_version="+b.schema_version+" and event_type in ('sale.confirmed','sale.reversed') and producer_login=current_user and enabled");
  if(!authority)return await finish({status:'FORBIDDEN_OR_UNCONFIGURED'});
  if(date(b.history_complete_through)<asOf)return await finish({status:'DATA_UNAVAILABLE'});
  // First paid subscription, not first currently active intent: refunded history remains in the chronology.
  // Read all intents through the cut, including contradictory rows. Never infer zero from missing data.
  const rows=await db.json("select coalesce(jsonb_agg(jsonb_build_object('intent',i.id,'status',i.status,'createdAt',i.created_at,'intentAmount',i.amount::text,'intentChannel',i.channel,'eventId',p.event_id,'paidAmount',p.amount::text,'paidChannel',p.channel,'confirmedAt',p.confirmed_at,'periodOrg',d.org_id,'periodAmount',d.amount::text,'periodStart',d.starts_at,'refundId',r.event_id,'refundedAt',r.recorded_at) order by p.confirmed_at nulls last,i.id),'[]'::jsonb) from n360_ly_sandbox.ly_bill_intent i left join n360_ly_sandbox.ly_bill_payment p on p.intent_id=i.id left join n360_ly_sandbox.ly_bill_period d on d.intent_id=i.id left join n360_ly_sandbox.ly_bill_refund_event r on r.intent_id=i.id where i.org_id="+lit(b.native_org_id)+"::uuid and i.created_at<="+t(asOf));
  const paid=[];
  for(const r of rows){
   if(!['pending','cancelled','confirmed','refunded'].includes(r.status))return await finish({status:'SOURCE_CONFLICT'});
   if(['pending','cancelled'].includes(r.status)){if(r.eventId||r.periodOrg||r.refundId)return await finish({status:'SOURCE_CONFLICT'});continue}
   if(!id(r.eventId)||!r.confirmedAt||!r.periodStart||r.periodOrg!==b.native_org_id||!amount(r.paidAmount)||r.paidAmount!==r.intentAmount||r.paidAmount!==r.periodAmount||r.paidChannel!==r.intentChannel||date(r.confirmedAt)<date(r.createdAt)||date(r.periodStart)<date(r.confirmedAt))return await finish({status:'SOURCE_CONFLICT'});
   if(r.status==='refunded'&&(!id(r.refundId)||!r.refundedAt||date(r.refundedAt)<date(r.confirmedAt)))return await finish({status:'SOURCE_CONFLICT'});
   if(r.status==='confirmed'&&r.refundId)return await finish({status:'SOURCE_CONFLICT'});
   if(date(r.confirmedAt)<=asOf)paid.push(r);
  }
  if(!paid.length)return await finish({status:'NO_CONFIRMED_ACTIVATION'});
  const first=paid[0];if(paid[1]&&date(paid[1].confirmedAt)===date(first.confirmedAt))return await finish({status:'SOURCE_CONFLICT'});
  const original=first.eventId,where="tenant_id="+lit(tenantId)+" and source_system="+lit(b.source_system);
  // Stable event identity and immutable content. Never overwrite a different financial fact.
  async function ensureEvent(eventType,eventId,occurredAt,originalEventId){
   const prior=await db.json("select coalesce((select jsonb_build_object('subject',subject_id,'product',product_id,'amount',amount_minor::text,'currency',currency,'occurredAt',occurred_at,'original',original_event_id,'evidence',evidence_ref,'version',schema_version) from naxa360_ref.source_event where "+where+" and source_event_id="+lit(eventId)+" and event_type="+lit(eventType)+"),'null'::jsonb)");
   const evidence="loyable-n2:"+eventId;
   if(prior){if(prior.subject!==b.customer_id||prior.product!==b.product_id||prior.amount!==first.paidAmount||prior.currency!==b.currency||date(prior.occurredAt)!==occurredAt||prior.original!==originalEventId||prior.evidence!==evidence||prior.version!==b.schema_version)throw Error('SOURCE_EVENT_CONFLICT');return false;}
   await db.query("insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency,original_event_id) values("+[lit(tenantId),lit(b.source_system),lit(eventId),lit(b.product_id),lit(eventType),b.schema_version,lit(b.customer_id),t(occurredAt),lit(evidence),first.paidAmount,lit(b.currency),originalEventId===null?'null':lit(originalEventId)].join(',')+")");return true;
  }
  // An older newly discovered source must not silently create a second first activation.
  const others=await db.json("select to_json(exists(select 1 from naxa360_ref.source_event where "+where+" and product_id="+lit(b.product_id)+" and subject_id="+lit(b.customer_id)+" and event_type='sale.confirmed' and source_event_id<>"+lit(original)+"))");
  if(others)return await finish({status:'SOURCE_CONFLICT'});
  const created=await ensureEvent('sale.confirmed',original,date(first.confirmedAt),null);
  const attribution=await db.json("select coalesce((select to_json(commercial_id) from naxa360_ref.sale_attribution where "+where+" and source_event_id="+lit(original)+"),'null'::json)");
  if(attribution!==null&&attribution!==b.commercial_id)throw Error('ATTRIBUTION_CONFLICT');
  if(attribution===null)await db.query("insert into naxa360_ref.sale_attribution(tenant_id,source_system,source_event_id,commercial_id) values("+[tenantId,b.source_system,original,b.commercial_id].map(lit).join(',')+")");
  let reversed=false;if(first.status==='refunded'&&date(first.refundedAt)<=asOf)reversed=await ensureEvent('sale.reversed',first.refundId,date(first.refundedAt),original);
  return await finish({status:'RECORDED',opportunityId,sourceEventId:original,created,reversed,renewalCount:paid.length-1});
 }finally{db.close()}
}
