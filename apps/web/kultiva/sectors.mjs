import {herdBlocked} from './herd-safety.mjs';
// Local agricultural diversification. No veterinary prescription, real funds or external recruitment.
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const pos=x=>Number.isSafeInteger(x)&&x>0;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const no=reason=>({ok:false,reason});
export const sectors=s=>({herds:s.herds??[],animalEvents:s.animalEvents??[],ponds:s.ponds??[],fishCycles:s.fishCycles??[],fishEvents:s.fishEvents??[],groups:s.groups??[],members:s.members??[],pledges:s.pledges??[],jobs:s.jobs??[],applications:s.applications??[],learning:s.learning??[]});
export function applySectors(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return no('INVALID_COMMAND');
 const prior=s.outbox.find(e=>e.id===c.id);
 if(prior)return JSON.stringify(canonical(prior.command))===JSON.stringify(canonical(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 if(!s.farms.some(f=>f.id===c.farmId))return no('UNKNOWN_FARM');
 let n=sectors(s);const p=c.payload??{};
 const get=(key,eid=c.entityId)=>n[key].find(x=>x.id===eid&&x.farmId===c.farmId);
 const add=(key,record)=>{n[key]=[...n[key],{id:c.entityId,farmId:c.farmId,version:1,...record}]};
 const patch=(key,record,changes)=>{n[key]=n[key].map(x=>x.id===record.id&&x.farmId===record.farmId?{...x,...changes,version:x.version+1}:x)};
 const fresh=key=>c.expectedVersion===0&&!n[key].some(x=>x.id===c.entityId);
 const match=x=>x&&x.version===c.expectedVersion;
 switch(c.kind){
 case 'herd.create':
  if(!fresh('herds')||!label(p.name)||!label(p.species)||!pos(p.count)||!date(p.date))return no('INVALID_HERD');
  add('herds',{name:p.name.trim(),species:p.species.trim(),count:p.count,start:p.date});break;
 case 'herd.event':{
  const h=get('herds');if(!match(h))return no('SCOPE_OR_VERSION');
  if(!date(p.date)||p.date<h.start||n.animalEvents.some(x=>x.farmId===c.farmId&&x.herdId===h.id&&x.date>p.date)||!label(p.note)||!['birth','arrival','death','departure','feed','weight','vaccination','health_observation'].includes(p.type)||!pos(p.quantity))return no('INVALID_HERD_EVENT');
  const unit=['birth','arrival','death','departure','vaccination'].includes(p.type)?'head':['feed','weight'].includes(p.type)?'g':'observation';
  if(p.type==='vaccination'&&p.quantity>h.count||p.type==='health_observation'&&p.quantity!==1||['feed','weight','health_observation'].includes(p.type)&&h.count===0)return no('INVALID_HERD_EVENT');
  if(p.type==='departure'&&herdBlocked(s,c.farmId,h.id,p.date))return no('HERD_HEALTH_HOLD');
  const delta=['birth','arrival'].includes(p.type)?p.quantity:['death','departure'].includes(p.type)?-p.quantity:0;
  const next=h.count+delta;if(!Number.isSafeInteger(next)||next<0)return no('INSUFFICIENT_ANIMALS');
  if(delta<0&&next<(s.animals??[]).filter(a=>a.farmId===c.farmId&&a.herdId===h.id&&a.status==='registered').length)return no('IDENTIFIED_ANIMAL_EXIT_REQUIRED');
  patch('herds',h,{count:next});
  n.animalEvents=[...n.animalEvents,{id:c.id,farmId:c.farmId,herdId:h.id,type:p.type,date:p.date,note:p.note.trim(),quantity:p.quantity,unit,verification:'declared'}];break;}
 case 'pond.create':
  if(!fresh('ponds')||!label(p.name)||!pos(p.areaM2))return no('INVALID_POND');
  add('ponds',{name:p.name.trim(),areaM2:p.areaM2});break;
 case 'fish.create':{
  const pond=get('ponds',p.pondId);
  if(!fresh('fishCycles')||!pond||!label(p.species)||!pos(p.count)||!date(p.date)||n.fishCycles.some(x=>x.pondId===pond.id&&x.farmId===c.farmId&&x.status==='active'))return no('INVALID_FISH_CYCLE');
  add('fishCycles',{pondId:pond.id,species:p.species.trim(),count:p.count,start:p.date,status:'active'});break;}
 case 'fish.event':{
  const f=get('fishCycles');if(!match(f))return no('SCOPE_OR_VERSION');
  if(f.status!=='active'||!date(p.date)||p.date<f.start||n.fishEvents.some(x=>x.farmId===c.farmId&&x.cycleId===f.id&&x.date>p.date)||!label(p.note)||!['mortality','harvest','feed','weight','water_observation'].includes(p.type)||!pos(p.quantity))return no('INVALID_FISH_EVENT');
  if(p.type==='water_observation'&&p.quantity!==1||f.count===0)return no('INVALID_FISH_EVENT');
  const delta=['mortality','harvest'].includes(p.type)?-p.quantity:0;
  const next=f.count+delta;if(!Number.isSafeInteger(next)||next<0)return no('INSUFFICIENT_FISH');
  patch('fishCycles',f,{count:next});
  n.fishEvents=[...n.fishEvents,{id:c.id,farmId:c.farmId,cycleId:f.id,type:p.type,date:p.date,note:p.note.trim(),quantity:p.quantity,unit:delta?'fish':p.type==='water_observation'?'observation':'g'}];break;}
 case 'fish.close':{
  const f=get('fishCycles');if(!match(f))return no('SCOPE_OR_VERSION');
  if(f.status!=='active'||f.count!==0||!date(p.date)||p.date<f.start||n.fishEvents.some(x=>x.farmId===c.farmId&&x.cycleId===f.id&&x.date>p.date)||(s.waterChecks??[]).some(x=>x.farmId===c.farmId&&x.cycleId===f.id&&x.date>p.date))return no('FISH_CYCLE_NOT_READY');
  patch('fishCycles',f,{status:'closed',end:p.date});break;}
 case 'group.create':
  if(!fresh('groups')||!label(p.name)||!pos(p.capacity)||p.capacity>10000)return no('INVALID_GROUP');
  add('groups',{name:p.name.trim(),capacity:p.capacity});break;
 case 'member.add':{
  const g=get('groups',p.groupId);
  if(!fresh('members')||!g||!label(p.alias)||!label(p.reference)||n.members.some(x=>x.groupId===g.id&&x.alias.toLowerCase()===p.alias.trim().toLowerCase())||n.members.filter(x=>x.groupId===g.id&&x.status==='active').length>=g.capacity)return no('MEMBERSHIP_DENIED');
  add('members',{groupId:g.id,alias:p.alias.trim(),reference:p.reference.trim(),status:'active'});break;}
 case 'member.suspend':case 'member.restore':{
  const m=get('members');if(!match(m)||!label(p.reference)||!date(p.date)||m.status!==(c.kind==='member.suspend'?'active':'suspended')||m.statusDate&&p.date<m.statusDate)return no('INVALID_MEMBER_STATUS');
  const g=get('groups',m.groupId);if(!g||c.kind==='member.restore'&&n.members.filter(x=>x.farmId===c.farmId&&x.groupId===g.id&&x.status==='active').length>=g.capacity)return no('MEMBERSHIP_DENIED');
  patch('members',m,{status:c.kind==='member.suspend'?'suspended':'active',statusDate:p.date,statusReference:p.reference.trim()});break;}
 case 'pledge.cancel':{
  const x=get('pledges');if(!match(x)||x.status!=='pledged'||!date(p.date)||!label(p.reference))return no('INVALID_PLEDGE_CANCEL');
  patch('pledges',x,{status:'cancelled',cancelDate:p.date,cancelReference:p.reference.trim()});break;}
 case 'pledge.create':{
  const m=get('members',p.memberId);
  if(!fresh('pledges')||!m||m.status!=='active'||!pos(p.amountXaf)||!label(p.purpose)||!date(p.due))return no('INVALID_PLEDGE');
  add('pledges',{memberId:m.id,groupId:m.groupId,amountXaf:p.amountXaf,purpose:p.purpose.trim(),due:p.due,status:'pledged',paymentState:'unverified'});break;}
 case 'job.create':
  if(!fresh('jobs')||!label(p.title)||!label(p.location)||!pos(p.slots)||p.slots>10000||!date(p.start)||!date(p.end)||p.end<p.start)return no('INVALID_JOB');
  add('jobs',{title:p.title.trim(),location:p.location.trim(),slots:p.slots,start:p.start,end:p.end,status:'draft_local'});break;
 case 'application.create':{
  const j=get('jobs',p.jobId);
  if(!fresh('applications')||!j||j.status!=='draft_local'||!label(p.alias)||p.consent!==true||(p.date!==undefined&&(!date(p.date)||p.date>j.end))||n.applications.some(x=>x.jobId===j.id&&x.alias.toLowerCase()===p.alias.trim().toLowerCase()))return no('APPLICATION_DENIED');
  add('applications',{jobId:j.id,alias:p.alias.trim(),consent:true,status:'draft_local',externalSubmission:false,...(p.date===undefined?{}:{date:p.date})});break;}
 case 'application.review':{
  const a=get('applications');if(!match(a))return no('SCOPE_OR_VERSION');
  const j=get('jobs',a.jobId);
  if(!j||j.status!=='draft_local'||a.status!=='draft_local'||!['shortlisted','declined'].includes(p.decision)||!label(p.reference)||(p.date!==undefined&&(!date(p.date)||p.date>j.end||a.date&&p.date<a.date||a.appealDate&&p.date<a.appealDate))||(a.appealDate&&p.date===undefined))return no('INVALID_REVIEW');
  if(p.decision==='shortlisted'&&n.applications.filter(x=>x.jobId===j.id&&x.status==='shortlisted').length>=j.slots)return no('CAPACITY_REACHED');
  patch('applications',a,{status:p.decision,reference:p.reference.trim(),...(p.date===undefined?{}:{reviewDate:p.date})});break;}
 case 'application.appeal':{
  const a=get('applications');if(!match(a)||a.status!=='declined'||a.appealDate||p.consent!==true||!date(p.date)||!label(p.reference))return no('INVALID_APPEAL');
  const j=get('jobs',a.jobId);if(!j||j.status!=='draft_local'||p.date>j.end||a.date&&p.date<a.date||a.reviewDate&&p.date<a.reviewDate)return no('INVALID_APPEAL');
  patch('applications',a,{status:'draft_local',appealDate:p.date,appealReference:p.reference.trim(),priorDecisionReference:a.reference});break;}
 case 'job.close':{
  const j=get('jobs');if(!match(j)||j.status!=='draft_local'||!date(p.date)||p.date<j.start||!label(p.reference)||n.applications.some(x=>x.farmId===c.farmId&&x.jobId===j.id&&(x.status==='draft_local'||x.date&&x.date>p.date||x.reviewDate&&x.reviewDate>p.date||x.appealDate&&x.appealDate>p.date)))return no('INVALID_JOB_CLOSE');
  patch('jobs',j,{status:'closed_local',closedAt:p.date,closeReference:p.reference.trim()});break;}
 case 'learning.create':
  if(!fresh('learning')||!label(p.title)||!label(p.source)||!label(p.learnerAlias)||!date(p.due))return no('INVALID_LEARNING');
  add('learning',{title:p.title.trim(),source:p.source.trim(),learnerAlias:p.learnerAlias.trim(),due:p.due,status:'planned',credential:'none'});break;
 case 'learning.complete':{
  const l=get('learning');if(!match(l))return no('SCOPE_OR_VERSION');
  if(l.status!=='planned'||!label(p.reference)||!date(p.date))return no('INVALID_LEARNING');
  patch('learning',l,{status:'completed_declared',reference:p.reference.trim(),completedAt:p.date});break;}
 default:return no('UNKNOWN_KIND');
 }
 return {ok:true,state:{...s,...n,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
