// Form Studio: immutable drafts + independent publication into existing Collect contract.
import {connect} from '../api/postgres-reference.mjs';
import {validateFormSchema,validateFields,importXlsFormRows} from './form-schema.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const j=v=>lit(JSON.stringify(v))+'::jsonb', t=v=>lit(v)+'::timestamptz';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const ver=v=>Number.isSafeInteger(v)&&v>0&&v<=2147483647;
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const need=(v,e='INVALID_INPUT')=>{if(!v)throw Error(e)};
export async function executeFormStudio({role,tenantId,actorId,asOf,command}){
 need(/^n360_form_[a-z0-9_]+$/.test(role)&&id(tenantId)&&id(actorId)&&iso(asOf),'FORBIDDEN');
 need(exact(command,['action','data'])&&['draft','import','simulate','publish','list'].includes(command.action));
 const {action,data:d}=command;
 const db=connect(role),where='tenant_id='+lit(tenantId);
 try{
  await db.query("set statement_timeout='15s'");await db.query("set lock_timeout='10s'");await db.query('begin');
  const cap=action==='publish'?'approve':action==='list'||action==='simulate'?'read':'author';
  const granted=await db.json("select to_json(exists(select 1 from naxa360_ref.collect_studio_access where "+where+" and actor_id="+lit(actorId)+" and db_login=current_user and capability="+lit(cap)+"))");
  need(granted,'FORBIDDEN');
  if(action==='list'){need(exact(d,[]));const capabilities=await db.json("select coalesce(jsonb_agg(capability order by capability),'[]'::jsonb) from naxa360_ref.collect_studio_access where "+where+" and actor_id="+lit(actorId)+" and db_login=current_user");const rows=await db.json("select coalesce(jsonb_agg(to_jsonb(x) order by form_id,version),'[]'::jsonb) from (select d.*,f.version is not null as published from naxa360_ref.collect_form_draft d left join naxa360_ref.collect_form f using(tenant_id,form_id,version) where d.tenant_id="+lit(tenantId)+") x");await db.query('commit');return {status:'OK',forms:rows,capabilities}}
  need(d&&id(d.formId)&&ver(d.version));
  const scope=where+' and form_id='+lit(d.formId);
  await db.query("select pg_advisory_xact_lock(hashtextextended("+lit(JSON.stringify(['form-studio',tenantId,d.formId]))+",0))");
  if(action==='draft'||action==='import'){
   const keys=['formId','version','productId','validFrom','validTo','maxOfflineDays',...(action==='draft'?['fields','labels']:['survey','choices'])];
   need(exact(d,keys)&&id(d.productId)&&iso(d.validFrom)&&iso(d.validTo)&&d.validFrom>=asOf&&d.validFrom<d.validTo&&Number.isSafeInteger(d.maxOfflineDays)&&d.maxOfflineDays>=0&&d.maxOfflineDays<=365);
   const {fields,labels}=action==='import'?importXlsFormRows({survey:d.survey,choices:d.choices}):d;
   validateFormSchema(fields);need(labels&&typeof labels==='object'&&!Array.isArray(labels)&&Object.keys(labels).length===fields.length&&fields.every(f=>Object.hasOwn(labels,f.id)&&typeof labels[f.id]==='string'&&labels[f.id].trim()&&labels[f.id].length<=200));
   const identical=await db.json("select coalesce((select to_json(author_id="+lit(actorId)+" and product_id="+lit(d.productId)+" and effective=tstzrange("+t(d.validFrom)+","+t(d.validTo)+",'[)') and fields="+j(fields)+" and labels="+j(labels)+" and max_offline_days="+d.maxOfflineDays+") from naxa360_ref.collect_form_draft where "+scope+" and version="+d.version+"),'null'::json)");
   if(identical===true){await db.query('commit');return {status:'DRAFT',formId:d.formId,version:d.version,replayed:true}}
   need(identical===null,'STALE_REVISION');
   const expected=await db.json("select to_json(coalesce(max(version),0)+1) from (select version from naxa360_ref.collect_form_draft where "+scope+" union all select version from naxa360_ref.collect_form where "+scope+") v");
   need(d.version===expected,'STALE_REVISION');
   await db.query("insert into naxa360_ref.collect_form_draft(tenant_id,form_id,version,product_id,effective,fields,labels,max_offline_days,author_id,authored_at) values("+[tenantId,d.formId].map(lit).concat(d.version,lit(d.productId),"tstzrange("+t(d.validFrom)+","+t(d.validTo)+",'[)')",j(fields),j(labels),d.maxOfflineDays,lit(actorId),t(asOf)).join(',')+")");
   await db.query('commit');return {status:'DRAFT',formId:d.formId,version:d.version};
  }
  const row=await db.json("select coalesce((select to_jsonb(d) from naxa360_ref.collect_form_draft d where "+scope+" and version="+d.version+"),'null'::jsonb)");need(row,'NOT_FOUND');
  if(action==='simulate'){need(exact(d,['formId','version','payload']));const valid=validateFields(row.fields,d.payload);await db.query('commit');return {status:valid?'VALID':'INVALID_FIELDS'}}
  need(exact(d,['formId','version']));need(row.author_id!==actorId,'SELF_APPROVAL');
  // Database publication trigger also enforces independent author/approver and immutable draft.
  const result=await db.json("select naxa360_ref.publish_collect_form("+[tenantId,d.formId].map(lit).concat(d.version,lit(actorId),t(asOf)).join(',')+")");
  await db.query('commit');return result;
 }finally{db.close()}
}
