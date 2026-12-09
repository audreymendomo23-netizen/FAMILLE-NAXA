// Candidate isolated loopback adapter. No token storage, no production configuration.
export async function pushObservation(base,token,entry,fetcher=globalThis.fetch){
 const u=new URL(base);if(u.origin!==base||u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||typeof token!=='string'||!token||!entry||typeof entry.eventId!=='string'||typeof entry.caseId!=='string'||typeof entry.scope!=='string')throw Error('ISOLATED_ONLY');
 const {eventId,caseId,observedAt,note,severity}=entry;
 const r=await fetcher(base+'/v1/sync/observation',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({eventId,caseId,observedAt,note,severity}),redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('SYNC_DENIED');const data=await r.json();
 if(data.eventId!==eventId||data.caseId!==caseId||data.scope!==entry.scope||data.state!=='acknowledged')throw Error('INVALID_RECEIPT');
 return data;
}

export async function pullObservations(base,token,scope,caseId,fetcher=globalThis.fetch){
 const u=new URL(base);if(u.origin!==base||u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||typeof token!=='string'||!token||typeof scope!=='string'||typeof caseId!=='string')throw Error('ISOLATED_ONLY');
 const r=await fetcher(base+'/v1/sync/pull',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({caseId}),redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('SYNC_DENIED');const data=await r.json();
 if(data.scope!==scope||data.caseId!==caseId||!Array.isArray(data.observations)||data.observations.length>100)throw Error('INVALID_SNAPSHOT');
 const ids=new Set();for(const x of data.observations){if(!x||x.caseId!==caseId||typeof x.id!=='string'||ids.has(x.id)||typeof x.note!=='string'||x.note.length>500||!Number.isSafeInteger(x.severity)||x.severity<0||x.severity>5||typeof x.observedAt!=='string'||!Number.isFinite(Date.parse(x.observedAt)))throw Error('INVALID_SNAPSHOT');ids.add(x.id)}
 return data.observations;
}
