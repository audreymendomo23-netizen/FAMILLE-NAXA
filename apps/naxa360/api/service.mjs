// NAXA 360 B1.2 reference HTTP service. Trusted ports are server-only.
// No production auth provider, data source or database connection is configured here.
import { resolvePolicy, snapshot } from '../domain/domain.mjs';
const types=new Set(['target','lifecycle','commission','score']);
const scopeKeys=new Set(['organizationId','unitId','assignmentId','productId','territoryId','segmentId']);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const exact=(v,k)=>object(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
const scopeValid=v=>object(v)&&Object.entries(v).every(([k,x])=>scopeKeys.has(k)&&id(x));
const subset=(a,b)=>Object.entries(a).every(([k,v])=>Object.hasOwn(b,k)&&b[k]===v);
const sameScope=(a,b)=>scopeValid(a)&&scopeValid(b)&&subset(a,b)&&subset(b,a);
const canonical=v=>JSON.stringify(v,(_,x)=>object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const denied=()=>json(403,{status:'FORBIDDEN'});
const unavailable=()=>json(503,{status:'SERVICE_UNAVAILABLE'});
function hasGrant(g,subjectId,scope,type,capability){
 return exact(g,['subjectId','scope','types','capabilities'])&&g.subjectId===subjectId&&sameScope(g.scope,scope)&&Array.isArray(g.types)&&g.types.includes(type)&&Array.isArray(g.capabilities)&&g.capabilities.includes(capability);
}
export function createCalculationHandler({authenticate,repository,clock=()=>new Date()}){
 if(typeof authenticate!=='function'||!repository||!['membership','policies','facts','recordOnce'].every(k=>typeof repository[k]==='function')||typeof clock!=='function')throw Error('INVALID_SERVER_PORTS');
 return async function handle(request){
  try{
   const url=new URL(request.url), match=/^\/v1\/tenants\/([A-Za-z0-9][A-Za-z0-9_.:-]{0,127})\/calculations\/(preview|record)$/.exec(url.pathname);
   if(!match||url.search)return json(404,{status:'NOT_FOUND'});
   if(request.method!=='POST')return json(405,{status:'METHOD_NOT_ALLOWED'});
   const authorization=request.headers.get('authorization')||'';
   const bearer=/^Bearer ([^\s,]+)$/.exec(authorization);
   if(!bearer||bearer[1].length>8192)return json(401,{status:'UNAUTHENTICATED'});
   // Verifier must validate signature, issuer, audience, expiry and revocation as applicable.
   const principal=await authenticate(bearer[1]);
   if(!principal||!id(principal.subject))return json(401,{status:'UNAUTHENTICATED'});
   const [,tenantId,mode]=match;
   // A session-scoped identity may not switch tenants even if the subject has other memberships.
   if(Object.hasOwn(principal,'tenantId')&&principal.tenantId!==tenantId)return denied();
   const execute=async (repository)=>{
   const membership=await repository.membership(principal.subject,tenantId);
   if(!membership||membership.active!==true||membership.actorId!==principal.subject||membership.tenantId!==tenantId||!Array.isArray(membership.grants))return denied();
   if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{status:'UNSUPPORTED_MEDIA_TYPE'});
   // Bounded stream before parsing; no trust in Content-Length.
   const reader=request.body?.getReader();
   if(!reader)return json(400,{status:'INVALID_REQUEST'});
   let bytes=0;const chunks=[];
   while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>16384){await reader.cancel();return json(413,{status:'PAYLOAD_TOO_LARGE'});}chunks.push(part.value);}
   let body;try{const buffer=new Uint8Array(bytes);let pos=0;for(const c of chunks){buffer.set(c,pos);pos+=c.byteLength;}body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer));}catch{return json(400,{status:'INVALID_REQUEST'});}
   const fields=['type','scope','subjectId','asOf'];
   if(!exact(body,mode==='record'?[...fields,'requestId']:fields)||!types.has(body.type)||!id(body.subjectId)||!scopeValid(body.scope)||!iso(body.asOf)||(mode==='record'&&!id(body.requestId)))return json(400,{status:'INVALID_REQUEST'});
   if(!membership.grants.some(g=>hasGrant(g,body.subjectId,body.scope,body.type,mode)))return denied();
   const now=clock();if(!(now instanceof Date)||!Number.isFinite(now.getTime()))return unavailable();
   if(Date.parse(body.asOf)>now.getTime())return json(400,{status:'FUTURE_AS_OF'});
   const query={tenantId,type:body.type,scope:body.scope,subjectId:body.subjectId,asOf:body.asOf};
   const fingerprint=canonical({type:body.type,scope:body.scope,subjectId:body.subjectId,asOf:body.asOf});
   if(mode==='record'&&typeof repository.lookupRecord==='function'){
    const prior=await repository.lookupRecord({tenantId,actorId:principal.subject,requestId:body.requestId,fingerprint});
    if(prior?.status==='CONFLICT')return json(409,{status:'IDEMPOTENCY_CONFLICT'});
    if(prior?.status==='REPLAYED'&&id(prior.snapshotId))return json(200,{status:'REPLAYED',snapshotId:prior.snapshotId});
    if(prior!==null)return unavailable();
   }
   const policies=await repository.policies(query);
   if(!Array.isArray(policies)||policies.some(p=>p?.tenantId!==tenantId))return unavailable();
   const resolved=resolvePolicy(policies,{tenantId,type:body.type,scope:body.scope,asOf:body.asOf});
   if(resolved.status!=='RESOLVED')return json(200,{status:'CONFIGURATION_REQUIRED'});
   const data=await repository.facts(query,resolved.policy);
   if(data===null)return json(200,{status:'DATA_UNAVAILABLE'});
   // The port must read canonical facts, never request-supplied values.
   if(!exact(data,['tenantId','subjectId','scope','type','asOf','factIds','input'])||data.tenantId!==tenantId||data.subjectId!==body.subjectId||data.type!==body.type||data.asOf!==body.asOf||!sameScope(data.scope,body.scope)||!Array.isArray(data.factIds)||!data.factIds.length||!data.factIds.every(id)||new Set(data.factIds).size!==data.factIds.length||data.input===null)return unavailable();
   const computed=snapshot(resolved.policy,data.input,body.asOf);
   if(computed.result.status!=='OK')return json(200,{status:computed.result.status});
   const envelope={tenantId,actorId:principal.subject,subjectId:body.subjectId,scope:body.scope,factIds:data.factIds,calculation:computed};
   if(mode==='preview')return json(200,{status:'PREVIEW',calculation:computed.result,policyId:computed.policyId,policyVersion:computed.policyVersion});
   // Production repository must enforce membership and idempotency atomically on write.
   // Fingerprint binds request identity, not current facts: repeated request returns original snapshot.
   const result=await repository.recordOnce({tenantId,actorId:principal.subject,requestId:body.requestId,fingerprint,envelope});
   if(result?.status==='CONFLICT')return json(409,{status:'IDEMPOTENCY_CONFLICT'});
   if(result?.status==='FORBIDDEN')return denied();
   if(!['CREATED','REPLAYED'].includes(result?.status)||!id(result.snapshotId))return unavailable();
   return json(result.status==='CREATED'?201:200,{status:result.status,snapshotId:result.snapshotId});
   };
   return typeof repository.withTransaction==='function'?await repository.withTransaction({actorId:principal.subject,tenantId},execute):await execute(repository);
  }catch{return unavailable();}
 };
}
