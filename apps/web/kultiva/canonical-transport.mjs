// Test-only loopback transport. No automatic local merge or remote credentials stored.
import {canonicalSeed,canonicalApply} from './canonical-core.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const rev=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000;
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const eq=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
function scope(s){if(!uuid(s?.siteId)||!uuid(s?.organizationId))throw Error('INVALID_SCOPE')}
async function request(base,token,path,p,fetcher){
 const u=new URL(base);if(u.origin!==base||u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||typeof token!=='string'||!token)throw Error('ISOLATED_ONLY');
 const r=await fetcher(base+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p),credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(r.status===409)throw Error('CANONICAL_CONFLICT_RELOAD');
 if(!r.ok)throw Error('CANONICAL_DENIED');
 const text=await r.text();if(text.length>4_000_000)throw Error('RESPONSE_LIMIT');return JSON.parse(text);
}
export function verifyCanonicalSnapshot(result,s){
 scope(s);
 if(result?.siteId!==s.siteId||result.organizationId!==s.organizationId||!rev(result.revision)||result.snapshot?.schema!==1||result.snapshot.farms?.length!==1||result.snapshot.farms[0].id!==s.siteId||!Array.isArray(result.snapshot.outbox)||result.snapshot.outbox.length!==result.revision)return false;
 try{
  const f=result.snapshot.farms[0];let state=canonicalSeed(s.siteId,f.name,f.structure);
  for(const row of result.snapshot.outbox){if(row.state!=='local_only'||row.id!==row.command?.id)return false;const next=canonicalApply(state,s.siteId,row.command);if(!next.ok||next.duplicate)return false;state=next.state;}
  return eq(state,result.snapshot);
 }catch{return false}
}
export async function readCanonical(base,token,s,fetcher=globalThis.fetch){
 scope(s);const r=await request(base,token,'/v1/canonical/read',{siteId:s.siteId},fetcher);
 if(!verifyCanonicalSnapshot(r,s))throw Error('INVALID_SNAPSHOT');return r;
}
export async function pushCanonical(base,token,s,revision,command,fetcher=globalThis.fetch){
 scope(s);if(!rev(revision)||!uuid(command?.id)||command.farmId!==s.siteId)throw Error('INVALID_COMMAND');
 const r=await request(base,token,'/v1/canonical/push',{siteId:s.siteId,revision,command},fetcher);
 if(r?.siteId!==s.siteId||r.organizationId!==s.organizationId||r.eventId!==command.id||!rev(r.revision)||r.revision<1||r.revision>revision+1||r.state!=='acknowledged'||r.paymentVerified!==false||r.externalDeliveryVerified!==false)throw Error('INVALID_RECEIPT');
 return r;
}

export async function recoverCanonicalReceipt(base,token,s,eventId,fetcher=globalThis.fetch){
 scope(s);if(!uuid(eventId))throw Error('INVALID_EVENT');
 const r=await request(base,token,'/v1/canonical/receipt',{siteId:s.siteId,eventId},fetcher);
 if(r?.siteId!==s.siteId||r.organizationId!==s.organizationId||r.eventId!==eventId||!rev(r.revision)||r.revision<1||r.state!=='acknowledged'||r.paymentVerified!==false||r.externalDeliveryVerified!==false)throw Error('INVALID_RECEIPT');
 return r;
}
