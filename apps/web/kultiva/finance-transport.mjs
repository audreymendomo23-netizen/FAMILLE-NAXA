// Isolated finance journal transport only; not a production endpoint or app journal migration.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const seq=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(v)&&BigInt(v)<=9223372036854775807n;
function validateScope(scope){if(!uuid(scope?.siteId)||!uuid(scope?.organizationId))throw Error('INVALID_SCOPE')}
async function request(base,token,path,p,fetcher){
 const u=new URL(base);if(u.origin!==base||u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||typeof token!=='string'||!token)throw Error('ISOLATED_ONLY');
 const r=await fetcher(base+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p),credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('FINANCE_DENIED');return r.json();
}
function receipt(r,scope){return r?.siteId===scope.siteId&&r.organizationId===scope.organizationId&&uuid(r.eventId)&&uuid(r.entryId)&&seq(r.sequence)&&r.sequence!=='0'&&Number.isSafeInteger(r.version)&&r.version>=1&&r.state==='acknowledged'&&r.posted===false&&r.verifiedPayment===false}
export async function pushFinance(base,token,scope,event,fetcher=globalThis.fetch){
 validateScope(scope);if(!uuid(event?.eventId)||!uuid(event.entryId)||!Number.isSafeInteger(event.expectedVersion)||event.expectedVersion<0||!['record','lock'].includes(event.command?.kind))throw Error('INVALID_EVENT');
 const r=await request(base,token,'/v1/finance/push',{siteId:scope.siteId,eventId:event.eventId,entryId:event.entryId,expectedVersion:event.expectedVersion,command:event.command},fetcher);
 if(!receipt(r,scope)||r.eventId!==event.eventId||r.entryId!==event.entryId||r.version!==event.expectedVersion+1)throw Error('INVALID_RECEIPT');return r;
}
export async function pullFinance(base,token,scope,after='0',fetcher=globalThis.fetch){
 validateScope(scope);if(!seq(after))throw Error('INVALID_CURSOR');
 const p=await request(base,token,'/v1/finance/pull',{siteId:scope.siteId,after},fetcher);
 if(p?.siteId!==scope.siteId||p.organizationId!==scope.organizationId||!Array.isArray(p.events)||p.events.length>100||typeof p.hasMore!=='boolean'||!seq(p.next)||p.hasMore&&p.events.length!==100)throw Error('INVALID_PAGE');
 let previous=BigInt(after);const seen=new Set();for(const e of p.events){const r=e?.receipt;if(!receipt(r,scope)||BigInt(r.sequence)<=previous||seen.has(r.eventId)||!['record','lock'].includes(e.command?.payload?.kind)||e.command.expectedVersion!==r.version-1)throw Error('INVALID_PAGE');previous=BigInt(r.sequence);seen.add(r.eventId)}
 if(BigInt(p.next)!==previous)throw Error('INVALID_CURSOR');return p;
}
