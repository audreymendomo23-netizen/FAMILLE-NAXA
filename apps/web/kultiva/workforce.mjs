// Local, consensual attendance; no GPS, biometric, payroll or remote acknowledgement.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const no=reason=>({ok:false,reason});
export function workforceSummary(s,farmId){const rows=(s.attendance??[]).filter(x=>x.farmId===farmId);return {records:rows.length,minutes:rows.reduce((n,x)=>n+BigInt(x.end-x.start),0n).toString(),verified:false}}
export function applyWorkforce(s,c){
 if(s?.schema!==1||![c?.id,c?.entityId,c?.farmId].every(id)||c.expectedVersion!==0||c.kind!=='workforce.attendance')return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(stable(prior.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},rows=s.attendance??[],staff=(s.launchDossiers??[]).find(x=>x.id===p.staffId&&x.farmId===c.farmId&&x.domain==='staff'&&x.status==='reviewed_local'&&x.staffStatus!=='suspended');
 if(!staff||staff.fields.f3!==true||p.consent!==true||!day(p.date)||p.date<staff.fields.f2||staff.staffStatusDate&&p.date<staff.staffStatusDate||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)||p.start<0||p.end>1440||p.end<=p.start||!label(p.reference)||rows.some(x=>x.id===c.entityId||x.farmId===c.farmId&&x.staffId===p.staffId&&x.date===p.date&&x.start<p.end&&p.start<x.end))return no('INVALID_ATTENDANCE');
 const row={id:c.entityId,farmId:c.farmId,staffId:p.staffId,date:p.date,start:p.start,end:p.end,reference:p.reference.trim(),consent:true,verified:false};
 return {ok:true,state:{...s,attendance:[...rows,row],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
