import {assessAcademy} from './knowledge.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const no=reason=>({ok:false,reason});
export function applyLearningFlow(s,c){
 if(s?.schema!==1||![c?.id,c?.entityId,c?.farmId].every(id))return no('INVALID_COMMAND');
 const old=s.outbox.find(x=>x.id===c.id);if(old)return JSON.stringify(stable(old.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},plans=s.studyPlans??[],attempts=s.planAttempts??[];
 if(!s.farms.some(x=>x.id===c.farmId)||!day(p.date)||!label(p.reference))return no('INVALID_PLAN');
 let next;
 if(c.kind==='learningflow.coachLink'){
  const project=(s.coach??[]).find(x=>x.id===p.projectId&&x.farmId==='personal'),cycle=s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId),links=s.coachLinks??[];
  if(c.expectedVersion!==0||!project||project.stage<7||!cycle||p.date<cycle.start||links.some(x=>x.id===c.entityId||x.projectId===project.id))return no('INVALID_COACH_LINK');
  next={...s,coachLinks:[...links,{id:c.entityId,farmId:c.farmId,projectId:project.id,cycleId:cycle.id,date:p.date,reference:p.reference.trim()}]};
 }else if(c.kind==='learningflow.plan'){
  if(c.expectedVersion!==0||!label(p.learner)||!assessAcademy(p.topic,0)||plans.some(x=>x.id===c.entityId))return no('INVALID_PLAN');
  next={...s,studyPlans:[...plans,{id:c.entityId,farmId:c.farmId,topic:p.topic,learner:p.learner.trim(),due:p.date,reference:p.reference.trim(),version:1,completedDate:null}]};
 }else if(c.kind==='learningflow.assess'||c.kind==='learningflow.assessedComplete'){
  const x=plans.find(x=>x.id===(c.kind==='learningflow.assess'?p.planId:c.entityId)&&x.farmId===c.farmId&&x.completedDate===null);
  if(!x||x.version!==c.expectedVersion||!Number.isSafeInteger(x.version+1))return no('INVALID_PLAN_VERSION');
  const own=attempts.filter(a=>a.farmId===c.farmId&&a.planId===x.id),last=own.at(-1);
  if(last&&p.date<last.date)return no('INVALID_DATE');
  if(c.kind==='learningflow.assess'){
   const result=assessAcademy(x.topic,p.answer);if(!result||attempts.some(a=>a.id===c.entityId))return no('INVALID_ASSESSMENT');
   next={...s,studyPlans:plans.map(a=>a.id===x.id?{...a,version:a.version+1}:a),planAttempts:[...attempts,{id:c.entityId,farmId:c.farmId,planId:x.id,date:p.date,answer:p.answer,correct:result.correct,reference:p.reference.trim()}]};
  }else{
   if(!last?.correct)return no('ASSESSMENT_REQUIRED');
   next={...s,studyPlans:plans.map(a=>a.id===x.id?{...a,version:a.version+1,completedDate:p.date,completionReference:p.reference.trim()}:a)};
  }
 }else return no('UNKNOWN_KIND');
 return {ok:true,state:{...next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
