import {createHmac,timingSafeEqual,createHash} from 'node:crypto';
const routes={zipple:['naxa-hotel'], 'naxa-services':['naxa-hotel']};
const id=v=>typeof v==='string'&&v.length>0&&v.length<=128&&/^[A-Za-z0-9_.:-]+$/.test(v);
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...ks].sort().join(',');
const deny=reason=>({status:'rejected',reason});
// Candidate server protocol: use raw bytes; a caller cannot assert verification or grant.
export async function receivePartner({raw,signature,keyId,repository,resolveKey,decide,now=Date.now()}={}){
 if(!Buffer.isBuffer(raw)||!raw.length||raw.length>4096||!/^v1=[a-f0-9]{64}$/.test(signature??'')||!id(keyId)||!Number.isSafeInteger(now)||now<0||typeof resolveKey!=='function'||typeof decide!=='function'||typeof repository?.transaction!=='function')return deny('TRANSPORT');
 const key=await resolveKey(keyId);
 if(!key||key.status!=='active'||!id(key.grantId)||!Buffer.isBuffer(key.secret)||key.secret.length<32||!Number.isSafeInteger(key.expiresAt)||now>=key.expiresAt)return deny('KEY');
 const mac=createHmac('sha256',key.secret).update(raw).digest();
 if(!timingSafeEqual(mac,Buffer.from(signature.slice(3),'hex')))return deny('SIGNATURE');
 let event;try{event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}catch{return deny('JSON')}
 if(!exact(event,['id','sourceApp','targetApp','organizationId','siteId','occurredAt','payload'])||!['id','organizationId','siteId'].every(k=>id(event[k]))||!Object.hasOwn(routes,event.sourceApp)||!routes[event.sourceApp].includes(event.targetApp)||!Number.isSafeInteger(event.occurredAt)||event.occurredAt<0||event.occurredAt>now||!Number.isSafeInteger(key.maxAgeMs)||key.maxAgeMs<0||now-event.occurredAt>key.maxAgeMs||!['sourceApp','targetApp','organizationId','siteId'].every(k=>event[k]===key[k]))return deny('SCOPE_OR_FRESHNESS');
 const digest=createHash('sha256').update(raw).digest('hex');
 return repository.transaction(async tx=>{
  // Recheck authorization inside the transaction against authoritative source/target context.
  const context=await tx.loadContext(event,keyId);
  if(!context||context.grant?.id!==key.grantId||context.grant?.status!=='active'||!['sourceApp','targetApp','organizationId','siteId'].every(k=>context.grant[k]===event[k])||!Number.isSafeInteger(context.grant.expiresAt)||now>=context.grant.expiresAt)return deny('GRANT');
  const prior=await tx.find(event);
  if(prior)return prior.digest===digest?{status:'recorded',reference:prior.reference,replayed:true}:deny('REFERENCE_COLLISION');
  const result=await decide(event,context,now);
  if(result?.status!=='ready_for_integration_record')return result??deny('DECISION');
  if(typeof tx.findReference!=='function')throw Error('REFERENCE_CHECK_REQUIRED');
  if(await tx.findReference(event,result))return deny('BUSINESS_REFERENCE_COLLISION');
  const saved=await tx.append(event,digest,result);
  if(!saved||saved.reference!==result.reference)throw Error('COMMIT_ACK_REQUIRED');
  return {status:'recorded',reference:saved.reference,replayed:false};
 });
}
