import {resolveIdentity} from './duo-identity-postgres.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const schema='duo_business_candidate.';
const roles={reception:['reception','manager'],payment:['accountant','finance_manager'],'night.close':['night_reception','manager'],'transfer.repair':['director']};
const same=(a,b)=>a&&b&&Object.keys(a).sort().join(',')===Object.keys(b).sort().join(',')&&Object.keys(a).every(k=>a[k]===b[k]);
const commands={reception:['id','organizationId','siteId','stayId','roomId','action','expectedVersion','roomVersion'],payment:['id','schoolId','studentId','yearId','claimId','expectedVersion'],'night.close':['id','organizationId','siteId','sessionId','expectedVersion'],'transfer.repair':['id','schoolId','transferId','expectedVersion']};
export function validBusinessCommand(operation,c,scope){
 if(!Object.hasOwn(commands,operation)||!c||Object.keys(c).sort().join(',')!==[...commands[operation]].sort().join(','))return false;
 if(!scope||!uuid(scope.organizationId)||!uuid(scope.siteId)||scope.appId!==(['reception','night.close'].includes(operation)?'naxa-hotel':'campus237'))return false;
 if(!commands[operation].filter(k=>!['action','expectedVersion','roomVersion'].includes(k)).every(k=>uuid(c[k])))return false;
 if(!commands[operation].filter(k=>['expectedVersion','roomVersion'].includes(k)).every(k=>Number.isSafeInteger(c[k])&&c[k]>=0&&c[k]<Number.MAX_SAFE_INTEGER))return false;
 return scope.appId==='naxa-hotel'?c.organizationId===scope.organizationId&&c.siteId===scope.siteId&&(operation!=='reception'||['checkin','checkout'].includes(c.action)):c.schoolId===scope.siteId;
}
export function identityBusinessAuthorizer({claims,clock=Date.now}={}){
 return async(db,scope,operation,c)=>{
  const action=operation==='reception'?'reception.'+c.action:operation==='payment'?'school.payment':operation;
  const s=await resolveIdentity(db,claims,{...scope,action},clock());
  if(!s)return null;
  // Role chosen only from verified assignments; intent must separately bind the actual role.
  return {userId:s.userId,deviceId:s.deviceId,roles:s.roles,expiresAt:s.expiresAt};
 };
}
// Shared server-only transaction layer. No grant to browser clients. The authorizer must
// verify Identity V2 in this same transaction; the lab supplies a synthetic implementation.
export function createBusinessPostgres({pool,scope,authorize,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||typeof authorize!=='function'||!['naxa-hotel','campus237'].includes(scope?.appId)||!uuid(scope.organizationId)||!uuid(scope.siteId))throw Error('BUSINESS_CONFIGURATION');
 const k=[scope.appId,scope.organizationId,scope.siteId],where='app_id=$1 AND organization_id=$2 AND site_id=$3';
 return {async transaction(run){
  const db=await pool.connect();let active=false,begun=false,bound=null,actor=null,operation=null,auth=null,intent=null,released=false;
  const check=()=>{if(!active||!bound||(clock()>=auth.expiresAt||clock()>=intent.expiresAt))throw Error('TRANSACTION_SCOPE_OR_EXPIRY')};
  const bind=async(op,c)=>{
   if(!active||bound||!validBusinessCommand(op,c,scope))return null;
   const a=await authorize(db,scope,op,c);if(!a||!uuid(a.userId)||!uuid(a.deviceId)||!Array.isArray(a.roles)||!Number.isSafeInteger(a.expiresAt)||a.expiresAt<=clock())return null;
   await db.query("SELECT set_config('duo.business.app',$1,true),set_config('duo.business.org',$2,true),set_config('duo.business.site',$3,true)",k);
   // Lock the entire site for the current candidate; avoids cross-operation races until narrower lock order is qualified.
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[JSON.stringify(k)]);
   const q=await db.query('SELECT body FROM '+schema+'intents WHERE '+where+' AND command_id=$4',[...k,c.id]);const i=q.rows[0]?.body;
   if(!i||i.status!=='verified'||!same(i.command,c)||i.actorId!==a.userId||i.deviceId!==a.deviceId||!roles[op].includes(i.role)||!a.roles.includes(i.role)||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=clock())return null;
   bound={...c};operation=op;auth=a;intent=i;
   actor={id:a.userId,deviceId:a.deviceId,role:i.role,organizationId:scope.organizationId,siteId:scope.siteId,schoolId:scope.siteId};
   return {actor,context:i.context??{}};
  };
  const record=async(kind,id)=>{check();if(!uuid(id))throw Error('RECORD_ID');const q=await db.query('SELECT body,version::text AS v FROM '+schema+'records WHERE '+where+' AND kind=$4 AND id=$5 FOR UPDATE',[...k,kind,id]);const row=q.rows[0];if(!row)return null;if(String(row.body.version)!==row.v)throw Error('RECORD_VERSION');return row.body};
  const update=async(kind,row,old)=>{check();if(!uuid(row?.id)||row.version!==old+1)throw Error('VERSION_MISMATCH');const q=await db.query('UPDATE '+schema+'records SET body=$6::jsonb,version=$7 WHERE '+where+' AND kind=$4 AND id=$5 AND version=$8',[...k,kind,row.id,JSON.stringify(row),row.version,old]);if(q.rowCount!==1)throw Error('STALE_RECORD')};
  const prior=async()=>{check();const q=await db.query('SELECT body,actor_id::text AS actor_id,device_id::text AS device_id,operation FROM '+schema+'commits WHERE '+where+' AND command_id=$4',[...k,bound.id]);const row=q.rows[0];if(!row)return null;return {...row.body,actorId:row.actor_id,deviceId:row.device_id,operation:row.operation}};
  const commit=async(body)=>{check();if(await prior())throw Error('COMMAND_COLLISION');await db.query('INSERT INTO '+schema+'commits(app_id,organization_id,site_id,command_id,actor_id,device_id,operation,body) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)',[...k,bound.id,actor.id,actor.deviceId,operation,JSON.stringify({...body,command:bound})])};
  const effect=async(kind,id,body)=>{check();await db.query('INSERT INTO '+schema+'effects(app_id,organization_id,site_id,command_id,kind,effect_id,body) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[...k,bound.id,kind,id,JSON.stringify(body)])};
  const paymentRef=async(ref,write=false)=>{check();if(operation!=='payment'||typeof ref!=='string'||!ref||ref.length>256)throw Error('PROVIDER_REF');if(write){await db.query('INSERT INTO '+schema+'payment_refs(app_id,organization_id,site_id,command_id,transaction_ref) VALUES($1,$2,$3,$4,$5)',[...k,bound.id,ref]);return true}const q=await db.query('SELECT transaction_ref FROM '+schema+'payment_refs WHERE '+where+' AND transaction_ref=$4',[...k,ref]);return q.rowCount===1};
  try{await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');begun=true;active=true;
   const result=await run({bind,record,update,prior,commit,effect,paymentRef,check});
   if(bound)check();active=false;await db.query('COMMIT');begun=false;return result;
  }catch(e){active=false;if(begun){try{await db.query('ROLLBACK')}catch{released=true;db.release(e)}}throw e}finally{if(!released)db.release()}
 }};
}
