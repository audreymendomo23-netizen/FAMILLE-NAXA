// Local, consented regional projection; no public map, diagnostic or remote notification.
export const surveillanceRegions=['Adamaoua','Centre','Est','Extrême-Nord','Littoral','Nord','Nord-Ouest','Ouest','Sud','Sud-Ouest'];
const label=x=>typeof x==='string'&&x.trim().length>=1&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export const surveillanceRows=(s,farmId,caseId)=>(s.surveillance??[]).filter(e=>e.farmId===farmId&&e.caseId===caseId);
export const focusConsent=rows=>rows.filter(e=>['focus','revoke'].includes(e.action)).at(-1);
export function regionalFocus(s,asOf){
 if(!day(asOf))return [];
 const cutoff=new Date(Date.parse(asOf)-30*86400000).toISOString().slice(0,10),groups=new Map();
 for(const c of (s.cases??[]).filter(c=>c.status==='open')){
  const x=focusConsent(surveillanceRows(s,c.farmId,c.id).filter(e=>e.date<=asOf));
  if(!x||x.action!=='focus'||x.date<cutoff||!surveillanceRegions.includes(x.region))continue;
  if(!groups.has(x.region))groups.set(x.region,new Set());groups.get(x.region).add(c.farmId);
 }
 return surveillanceRegions.filter(r=>(groups.get(r)?.size??0)>=3).map(region=>({region,band:'3+',localOnly:true,diagnosisVerified:false}));
}
export function applySurveillance(s,c){
 const p=c.payload??{},x=(s.cases??[]).find(x=>x.id===p.caseId&&x.farmId===c.farmId),rows=surveillanceRows(s,c.farmId,p.caseId),all=s.surveillance??[],no=()=>({ok:false,reason:'INVALID_SURVEILLANCE'});
 if(!x||c.expectedVersion!==rows.length||all.some(e=>e.id===c.entityId)||!day(p.date)||p.date<x.date||rows.some(e=>e.date>p.date)||!label(p.reference)||rows.some(e=>e.reference.toUpperCase()===p.reference.trim().toUpperCase())||p.confirm!==true)return no();
 if(x.status!=='open'&&p.action!=='revoke')return no();
 const events=(s.careEvents??[]).filter(e=>e.farmId===c.farmId&&e.caseId===x.id&&e.date<=p.date);
 let extra={};
 switch(p.action){
 case 'focus':
  if(!surveillanceRegions.includes(p.region)||p.consent!==true||focusConsent(rows)?.action==='focus')return no();
  extra={region:p.region,consent:true};break;
 case 'revoke':
  if(focusConsent(rows)?.action!=='focus')return no();break;
 case 'comparison':{
  const before=events.find(e=>e.id===p.beforeId),after=events.find(e=>e.id===p.afterId);
  if(!before||!after||after.type!=='followup'||after.date<=before.date||!label(p.beforeEvidence)||!label(p.afterEvidence)||p.beforeEvidence.trim().toUpperCase()===p.afterEvidence.trim().toUpperCase()||rows.some(e=>e.action==='comparison'&&e.beforeId===before.id&&e.afterId===after.id))return no();
  extra={beforeId:before.id,afterId:after.id,beforeSeverity:before.severity,afterSeverity:after.severity,delta:after.severity-before.severity,beforeEvidence:p.beforeEvidence.trim(),afterEvidence:p.afterEvidence.trim(),mediaStored:false};break;}
 case 'escalation':{
  const e=events.find(e=>e.id===p.observationId);
  if(!e||!label(p.reason)||p.consent!==true||rows.some(r=>r.action==='escalation'&&r.observationId===e.id))return no();
  extra={observationId:e.id,reason:p.reason.trim(),notificationSent:false};break;}
 case 'intervention':{
  const plan=(s.carePlans??[]).find(e=>e.id===p.planId&&e.farmId===c.farmId&&e.caseId===x.id&&e.status==='completed_declared'&&e.completedAt<=p.date),e=events.find(e=>e.id===p.observationId&&e.type==='followup');
  if(!plan||!e||e.date<plan.completedAt||!label(p.evidenceReference)||rows.some(r=>r.action==='intervention'&&r.planId===plan.id))return no();
  extra={planId:plan.id,observationId:e.id,evidenceReference:p.evidenceReference.trim(),effectVerified:false};break;}
 case 'recurrence':{
  const old=(s.cases??[]).find(e=>e.id===p.priorCaseId&&e.farmId===c.farmId&&e.cycleId===x.cycleId&&e.status==='closed'&&e.date<x.date);
  if(!old||!label(p.reason)||rows.some(e=>e.action==='recurrence'&&e.priorCaseId===old.id))return no();
  extra={priorCaseId:old.id,reason:p.reason.trim(),recurrenceVerified:false};break;}
 default:return no();
 }
 const entry={id:c.entityId,farmId:c.farmId,caseId:x.id,date:p.date,reference:p.reference.trim(),action:p.action,...extra};
 return {ok:true,state:{...s,surveillance:[...all,entry],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
