// Adapted SyncEnvelope / queue semantics: app isolated, tenant + actor + device scoped.
// Server-only disposable reference. Never accept a client-selected database login.
import {createHash} from 'node:crypto';
import {connect} from '../api/postgres-reference.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const j=v=>lit(JSON.stringify(v))+'::jsonb';
const t=v=>lit(v)+'::timestamptz';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const exact=(v,k)=>obj(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const positive=v=>Number.isSafeInteger(v)&&v>0;
const canonical=v=>JSON.stringify(v,(_,x)=>obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
function validateFields(fields,payload){
 if(!Array.isArray(fields)||!fields.length||!obj(payload))throw Error('INVALID_FORM');
 const seen=new Set();
 for(const f of fields){
  if(!obj(f)||!id(f.id)||seen.has(f.id)||typeof f.required!=='boolean'||!['text','integer','choice','boolean'].includes(f.type))throw Error('INVALID_FORM');
  seen.add(f.id);
  if(f.type==='text'&&(!exact(f,['id','type','required','maxLength'])||!positive(f.maxLength)))throw Error('INVALID_FORM');
  if(f.type==='integer'&&(!exact(f,['id','type','required','min','max'])||!Number.isSafeInteger(f.min)||!Number.isSafeInteger(f.max)||f.min>f.max))throw Error('INVALID_FORM');
  if(f.type==='choice'&&(!exact(f,['id','type','required','choices'])||!Array.isArray(f.choices)||!f.choices.length||!f.choices.every(id)||new Set(f.choices).size!==f.choices.length))throw Error('INVALID_FORM');
  if(f.type==='boolean'&&!exact(f,['id','type','required']))throw Error('INVALID_FORM');
  if(!Object.hasOwn(payload,f.id)){if(f.required)return false;continue;}
  const v=payload[f.id];
  if(f.type==='text'&&(typeof v!=='string'||v.trim()===''||v.length>f.maxLength))return false;
  if(f.type==='integer'&&(!Number.isSafeInteger(v)||v<f.min||v>f.max))return false;
  if(f.type==='choice'&&!f.choices.includes(v))return false;
  if(f.type==='boolean'&&typeof v!=='boolean')return false;
 }
 return Object.keys(payload).every(k=>seen.has(k));
}
export async function ingestCollectReference({role,principal,event,asOf}){
 const invalid={status:'REJECTED',reason:'INVALID_EVENT',...(id(event?.eventId)?{eventId:event.eventId}:{})};
 if(!/^n360_collect_[a-z0-9_]+$/.test(role)||!exact(principal,['tenantId','actorId','deviceId'])||!Object.values(principal).every(id)||!date(asOf))throw Error('INVALID_SERVER_CONTEXT');
 if(!exact(event,['appId','schemaVersion','tenantId','actorId','deviceId','eventId','deviceSequence','formId','formVersion','productId','occurredAt','payload'])||event.appId!=='naxa360'||event.schemaVersion!==1||!['tenantId','actorId','deviceId','eventId','formId','productId'].every(k=>id(event[k]))||!positive(event.deviceSequence)||!positive(event.formVersion)||event.formVersion>2147483647||!date(event.occurredAt)||!obj(event.payload)||Buffer.byteLength(canonical(event))>65536||event.occurredAt>asOf)return invalid;
 if(['tenantId','actorId','deviceId'].some(k=>event[k]!==principal[k]))return {status:'REJECTED',reason:'FORBIDDEN',eventId:event.eventId};
 const e=event,fingerprint=createHash('sha256').update(canonical(e)).digest('hex');
 const scope='tenant_id='+lit(e.tenantId)+' and actor_id='+lit(e.actorId)+' and device_id='+lit(e.deviceId);
 const db=connect(role);
 try{
  await db.query("set statement_timeout='15s'");await db.query("set lock_timeout='10s'");
  await db.query('begin');
  // Serialize retries for the same device; explicit conflicts, never overwrite history.
  await db.query('select pg_advisory_xact_lock(hashtextextended('+lit(JSON.stringify([e.tenantId,e.actorId,e.deviceId]))+',0))');
  const authorized=await db.json("select to_json(exists(select 1 from naxa360_ref.collect_device where "+scope+") and exists(select 1 from naxa360_ref.collect_grant where tenant_id="+lit(e.tenantId)+" and actor_id="+lit(e.actorId)+" and product_id="+lit(e.productId)+"))");
  const finish=async result=>{await db.query('commit');return {...result,eventId:e.eventId};};
  if(!authorized)return finish({status:'REJECTED',reason:'FORBIDDEN'});
  const prior=await db.json("select coalesce((select json_build_object('fingerprint',fingerprint,'eventId',event_id) from naxa360_ref.collect_submission where "+scope+" and event_id="+lit(e.eventId)+"),'null'::json)");
  if(prior)return finish(prior.fingerprint===fingerprint?{status:'ACKNOWLEDGED',eventId:e.eventId,replayed:true}:{status:'CONFLICT',reason:'EVENT_ID_REUSED'});
  const used=await db.json("select to_json(exists(select 1 from naxa360_ref.collect_submission where "+scope+" and device_sequence="+e.deviceSequence+"))");
  if(used)return finish({status:'CONFLICT',reason:'SEQUENCE_REUSED'});
  const form=await db.json("select coalesce((select to_jsonb(f) from naxa360_ref.collect_form f where tenant_id="+lit(e.tenantId)+" and form_id="+lit(e.formId)+" and version="+e.formVersion+" and product_id="+lit(e.productId)+" and effective @> "+t(e.occurredAt)+"),'null'::jsonb)");
  if(!form)return finish({status:'CONFLICT',reason:'FORM_VERSION_UNAVAILABLE'});
  if(Date.parse(asOf)-Date.parse(e.occurredAt)>form.max_offline_days*86400000)return finish({status:'REJECTED',reason:'OFFLINE_WINDOW_EXCEEDED'});
  if(!validateFields(form.fields,e.payload))return finish({status:'REJECTED',reason:'INVALID_FIELDS'});
  await db.query("insert into naxa360_ref.collect_submission(tenant_id,actor_id,device_id,event_id,device_sequence,form_id,form_version,product_id,occurred_at,fingerprint,payload) values("+[lit(e.tenantId),lit(e.actorId),lit(e.deviceId),lit(e.eventId),e.deviceSequence,lit(e.formId),e.formVersion,lit(e.productId),t(e.occurredAt),lit(fingerprint),j(e.payload)].join(',')+")");
  return await finish({status:'ACKNOWLEDGED',eventId:e.eventId,replayed:false});
 }finally{db.close();}
}
