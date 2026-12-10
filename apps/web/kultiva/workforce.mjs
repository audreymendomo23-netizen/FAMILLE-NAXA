// Local, consensual attendance; no GPS, biometric, payroll or remote acknowledgement.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const no=reason=>({ok:false,reason});
export function workforceSummary(s,farmId){const rows=(s.attendance??[]).filter(x=>x.farmId===farmId);return {records:rows.length,minutes:rows.reduce((n,x)=>n+BigInt(x.end-x.start),0n).toString(),verified:false}}
export function applyWorkforce(s,c){
 if(s?.schema!==1||![c?.id,c?.entityId,c?.farmId].every(id)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0||!['workforce.attendance','workforce.assign','workforce.assignmentFinish'].includes(c.kind))return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(stable(prior.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},assignments=s.workAssignments??[];
 const append=next=>({ok:true,state:{...s,...next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}});
 if(c.kind==='workforce.assignmentFinish'){
  const x=assignments.find(x=>x.id===c.entityId&&x.farmId===c.farmId);
  if(!x||x.status!=='planned'||x.version!==c.expectedVersion||!day(p.date)||p.date<x.date||!label(p.reference)||p.confirm!==true||!['completed','cancelled'].includes(p.to))return no('INVALID_ASSIGNMENT_TRANSITION');
  return append({workAssignments:assignments.map(a=>a.id===x.id?{...a,status:p.to,version:a.version+1,decisionDate:p.date,decisionReference:p.reference.trim()}:a)});
 }
 const rows=s.attendance??[],staff=(s.launchDossiers??[]).find(x=>x.id===p.staffId&&x.farmId===c.farmId&&x.domain==='staff'&&x.status==='reviewed_local'&&x.staffStatus!=='suspended');
 if(c.expectedVersion!==0)return no('INVALID_COMMAND');
 if(!staff||staff.fields.f3!==true||p.consent!==true||!day(p.date)||p.date<staff.fields.f2||staff.staffStatusDate&&p.date<staff.staffStatusDate||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)||p.start<0||p.end>1440||p.end<=p.start||!label(p.reference)||(c.kind==='workforce.attendance'&&rows.some(x=>x.id===c.entityId||x.farmId===c.farmId&&x.staffId===p.staffId&&x.date===p.date&&x.start<p.end&&p.start<x.end)))return no('INVALID_ATTENDANCE');
 if(c.kind==='workforce.assign'){
  if(!label(p.activity)||!label(p.risk)||!label(p.precaution)||p.safetyConfirmed!==true||assignments.some(x=>x.id===c.entityId||x.farmId===c.farmId&&x.staffId===p.staffId&&x.date===p.date&&x.status!=='cancelled'&&x.start<p.end&&p.start<x.end)||(s.launchDossiers??[]).some(x=>x.farmId===c.farmId&&x.domain==='staffWork'&&x.fields.f0===p.staffId&&x.fields.f2===p.date&&x.status!=='cancelled'&&!x.decision))return no('INVALID_ASSIGNMENT');
  return append({workAssignments:[...assignments,{id:c.entityId,farmId:c.farmId,staffId:p.staffId,date:p.date,start:p.start,end:p.end,activity:p.activity.trim(),risk:p.risk.trim(),precaution:p.precaution.trim(),reference:p.reference.trim(),consent:true,safetyDeclared:true,status:'planned',version:1,verified:false}]});
 }
 const row={id:c.entityId,farmId:c.farmId,staffId:p.staffId,date:p.date,start:p.start,end:p.end,reference:p.reference.trim(),consent:true,verified:false};
 return {ok:true,state:{...s,attendance:[...rows,row],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
