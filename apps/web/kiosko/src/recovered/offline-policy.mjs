// Contract adaptation of BOOTIK offline-business 2eb23b6f50a041b9ec202705f0c895231d8c58ba; no network or storage.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const allowed=new Set(['deposit','withdrawal','supply','sale','receive','expense','commission','request','credit','repay']);
export function manualDraft(scope,c){
 if(!scope||scope.appId!=='kiosko'||![scope.orgId,scope.memberId,scope.siteId,c?.id].every(uuid)||typeof scope.scopeStamp!=='string'||!/^[0-9a-f]{32}$/.test(scope.scopeStamp)||!allowed.has(c.kind)||!Number.isSafeInteger(c.amount)||c.amount<=0)throw Error('INVALID_DRAFT');
 const fields={id:c.id,kind:c.kind,amount:c.amount};
 for(const k of ['network','item','ref','target'])if(c[k]!==undefined){if(typeof c[k]!=='string'||c[k].length>64)throw Error('INVALID_FIELD');fields[k]=c[k]}
 return {appId:'kiosko',orgId:scope.orgId,memberId:scope.memberId,siteId:scope.siteId,scopeStamp:scope.scopeStamp,eventId:c.id,payload:fields,state:'queued'};
}
export function receiptMatches(d,r){return !!d&&!!r&&d.appId==='kiosko'&&r.appId==='kiosko'&&['orgId','memberId','siteId','scopeStamp','eventId'].every(k=>r[k]===d[k])&&r.state==='acknowledged'&&r.kind===d.payload.kind&&r.amount===d.payload.amount&&['network','item','ref','target'].every(k=>(r[k]??null)===(d.payload[k]??null))}
