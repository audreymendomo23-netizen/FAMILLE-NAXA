// B4.6 reference signed HTTP adapter; trusted role mapping, no production identity provider.
import {connect} from '../api/postgres-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const uint=v=>Number.isSafeInteger(v)&&v>=0;
export async function objectiveStudioReference({role,tenantId,rootId,productId,asOf,command=null}){
 if(!/^n360_obj_[a-z0-9_]+$/.test(role)||![tenantId,rootId,productId].every(id)||!iso(asOf))throw Error('INVALID_CONTEXT');
 const db=connect(role);
 try{
  await db.query("set statement_timeout='15s'");await db.query("set lock_timeout='10s'");
  const args=[tenantId,rootId,productId].map(lit).concat(lit(asOf)+'::timestamptz').join(',');
  if(!command)return await db.json('select naxa360_ref.objective_studio_state('+args+')');
  const {action,expectedRevision,plan}=command;
  if(!['save','simulate','publish','close'].includes(action)||!uint(expectedRevision)||expectedRevision>2147483647)throw Error('INVALID_COMMAND');
  return await db.json('select naxa360_ref.objective_studio_command('+args+','+lit(action)+','+expectedRevision+','+lit(JSON.stringify(plan??{}))+'::jsonb)');
 }finally{db.close()}
}
export function createObjectiveStudioHandler({authenticate,roleFor,clock=()=>new Date(),execute=objectiveStudioReference}){
 if([authenticate,roleFor,clock,execute].some(f=>typeof f!=='function'))throw Error('INVALID_PORTS');
 return async req=>{try{
  const url=new URL(req.url),m=/^\/v1\/tenants\/([^/]+)\/performance\/objective-studio\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if(!m||!m.slice(1).every(id)||[...url.searchParams.keys()].length!==1||!iso(url.searchParams.get('asOf')))return json(400,{status:'INVALID_REQUEST'});
  if(!['GET','POST'].includes(req.method))return json(405,{status:'METHOD_NOT_ALLOWED'});
  const auth=/^Bearer ([^\s,]+)$/.exec(req.headers.get('authorization')||'');
  const p=auth&&auth[1].length<=8192?await authenticate(auth[1]):null;
  if(!p||!id(p.subject)||!id(p.tenantId))return json(401,{status:'UNAUTHENTICATED'});
  const [,tenantId,rootId,productId]=m,asOf=url.searchParams.get('asOf');
  if(p.tenantId!==tenantId)return json(403,{status:'FORBIDDEN'});
  const now=clock();if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error('INVALID_CLOCK');
  // Planning future periods is permitted only if that exact period is already configured in SQL.
  const role=await roleFor(p);if(typeof role!=='string'||!/^n360_obj_[a-z0-9_]+$/.test(role))return json(403,{status:'FORBIDDEN'});
  let command=null;
  if(req.method==='POST'){
   if((req.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{status:'UNSUPPORTED_MEDIA_TYPE'});
   const reader=req.body?.getReader();if(!reader)return json(400,{status:'INVALID_REQUEST'});
   let total=0;const chunks=[];
   while(true){const x=await reader.read();if(x.done)break;total+=x.value.byteLength;if(total>262144){await reader.cancel();return json(413,{status:'PAYLOAD_TOO_LARGE'});}chunks.push(x.value)}
   try{command=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{return json(400,{status:'INVALID_REQUEST'});}
   if(!exact(command,['action','expectedRevision','plan'])||!['save','simulate','publish','close'].includes(command.action)||!uint(command.expectedRevision)||command.expectedRevision>2147483647||(command.action==='save'?(!Array.isArray(command.plan)||!command.plan.length||command.plan.length>10000||!command.plan.every(x=>exact(x,['kind','id','target','priority'])&&['unit','personal'].includes(x.kind)&&id(x.id)&&uint(x.target)&&uint(x.priority))):command.plan!==null))return json(400,{status:'INVALID_REQUEST'});
  }
  const r=await execute({role,tenantId,rootId,productId,asOf,command});
  if(!r||typeof r.status!=='string')throw Error('INVALID_RESULT');
  const code=['FORBIDDEN','SELF_APPROVAL'].includes(r.status)?403:['INVALID_PLAN','DUPLICATE_PLAN_ROW','ALLOCATION_MISMATCH','INVALID_COMMAND'].includes(r.status)?422:['STALE_REVISION','ALREADY_PUBLISHED','SIMULATION_REQUIRED','PERIOD_CLOSED','COHORT_CHANGED','PUBLICATION_CONFLICT','NO_DRAFT'].includes(r.status)?409:['PERIOD_NOT_CONFIGURED','NOT_CONFIGURED'].includes(r.status)?404:['OK','SAVE','SIMULATE','PUBLISH','CLOSE'].includes(r.status)?200:503;
  return json(code,code===503?{status:'SERVICE_UNAVAILABLE'}:r);
 }catch{return json(503,{status:'SERVICE_UNAVAILABLE'})}};
}
