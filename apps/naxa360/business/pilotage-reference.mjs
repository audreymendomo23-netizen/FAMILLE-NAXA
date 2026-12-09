// B9.2/3: configured coaching curricula, participant-scoped progress, safe KPI exports.
// No automated HR determination, no inferred results, no unauthorized distribution.
import {describeMetric} from '../bi/cockpit-model.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const text=(v,max=500)=>typeof v==='string'&&v.trim()&&v.length<=max;
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const need=(v,e='INVALID_INPUT')=>{if(!v)throw Error(e)};
const roles=['commercial','supervisor','manager','director'];
export function validateTraining(v){
 need(exact(v,['title','profile','steps'])&&text(v.title,120)&&roles.includes(v.profile)&&Array.isArray(v.steps)&&v.steps.length>0&&v.steps.length<=100);
 const ids=new Set();for(const s of v.steps){need(exact(s,['id','label','description'])&&id(s.id)&&!ids.has(s.id)&&text(s.label,120)&&text(s.description,2000));ids.add(s.id)}
}
export function coachingView(state,ctx){
 return (state.coachingPlans??[]).filter(p=>p.learnerId===ctx.actorId&&ctx.capabilities.includes(p.profile)||p.coachId===ctx.actorId&&ctx.capabilities.includes('coaching-admin'));
}
export function coachingCommand(s,ctx,a,d,policy){
 const plans=s.coachingPlans??=[];
 if(a==='coaching-assign'){
  need(ctx.capabilities.includes('coaching-admin'),'FORBIDDEN');
  need(exact(d,['id','learnerId','policyId','version','dueAt'])&&[d.id,d.learnerId,d.policyId].every(id)&&Number.isSafeInteger(d.version)&&d.version>0&&iso(d.dueAt)&&d.dueAt>ctx.now);
  need(d.learnerId!==ctx.actorId&&Array.isArray(ctx.eligibleLearners)&&ctx.eligibleLearners.some(x=>x.actorId===d.learnerId&&x.profile===policy.value.profile),'FORBIDDEN');
  need(!plans.some(x=>x.id===d.id),'ALREADY_EXISTS');
  need(!plans.some(x=>x.learnerId===d.learnerId&&x.policyId===d.policyId&&x.version===d.version&&x.status==='active'),'ALREADY_EXISTS');
  plans.push({id:d.id,learnerId:d.learnerId,coachId:ctx.actorId,policyId:d.policyId,version:d.version,title:policy.value.title,profile:policy.value.profile,dueAt:d.dueAt,assignedAt:ctx.now,status:'active',steps:policy.value.steps.map(x=>({...x,status:'pending'})),history:[]});
  return {status:'ASSIGNED',id:d.id};
 }
 const p=plans.find(x=>x.id===d.id);
 need(p&&coachingView(s,ctx).some(x=>x.id===d.id),'FORBIDDEN');
 need(p.status==='active','INVALID_TRANSITION');
 need(exact(d,['id','stepId','evidence'])&&id(d.id)&&id(d.stepId)&&text(d.evidence,1000));
 const step=p.steps.find(x=>x.id===d.stepId);need(step,'NOT_FOUND');
 if(a==='coaching-submit'){need(ctx.actorId===p.learnerId&&ctx.capabilities.includes(p.profile),'FORBIDDEN');need(['pending','returned'].includes(step.status),'INVALID_TRANSITION');step.status='submitted';}
 else if(a==='coaching-approve'||a==='coaching-return'){need(ctx.actorId===p.coachId&&ctx.capabilities.includes('coaching-admin'),'FORBIDDEN');need(step.status==='submitted','INVALID_TRANSITION');step.status=a==='coaching-approve'?'approved':'returned';}
 else throw Error('INVALID_INPUT');
 p.history.push({stepId:step.id,status:step.status,actorId:ctx.actorId,at:ctx.now,evidence:d.evidence});
 if(p.steps.every(x=>x.status==='approved')){p.status='completed';p.completedAt=ctx.now}
 return {status:step.status.toUpperCase(),id:p.id,stepId:step.id,completed:p.status==='completed'};
}
export function checkCoachingReplay(s,ctx,a,d){
 if(!a.startsWith('coaching-'))return;
 if(a==='coaching-assign'){need(ctx.capabilities.includes('coaching-admin'),'FORBIDDEN');const existing=(s.coachingPlans??[]).find(x=>x.id===d.id);if(existing)need(existing.coachId===ctx.actorId,'FORBIDDEN');return}
 const p=coachingView(s,ctx).find(x=>x.id===d.id);need(p,'FORBIDDEN');
 if(a==='coaching-submit')need(p.learnerId===ctx.actorId,'FORBIDDEN');else need(p.coachId===ctx.actorId&&ctx.capabilities.includes('coaching-admin'),'FORBIDDEN');
}
const csvCell=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
export function reportCsv(cockpit){
 // Forbidden entries are omitted entirely, including their subject and label.
 const visible=cockpit.rows.filter(r=>r.status!=='FORBIDDEN'),rows=[['Indicateur','Type','Statut','Valeur','Politique','Version','Date UTC']];
 for(const r of visible)rows.push([r.label,r.type,r.status,r.status==='OK'?describeMetric(r):'',r.policyId??'',r.policyVersion??'',cockpit.asOf]);
 return {status:visible.length===cockpit.rows.length&&cockpit.status==='OK'?'OK':'PARTIAL',consistency:cockpit.consistency,asOf:cockpit.asOf,excludedCount:cockpit.rows.length-visible.length,rowCount:visible.length,csv:rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'};
}
