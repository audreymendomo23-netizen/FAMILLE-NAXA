// Candidate isolated loopback adapter. No token storage, no production configuration.
export async function pushObservation(base,token,entry,fetcher=globalThis.fetch){
 const u=new URL(base);if(u.origin!==base||u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||typeof token!=='string'||!token||!entry||typeof entry.eventId!=='string'||typeof entry.caseId!=='string'||typeof entry.scope!=='string')throw Error('ISOLATED_ONLY');
 const {eventId,caseId,observedAt,note,severity}=entry;
 const r=await fetcher(base+'/v1/sync/observation',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({eventId,caseId,observedAt,note,severity}),redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('SYNC_DENIED');const data=await r.json();
 if(data.eventId!==eventId||data.caseId!==caseId||data.scope!==entry.scope||data.state!=='acknowledged')throw Error('INVALID_RECEIPT');
 return data;
}
