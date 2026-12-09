// CRM-01/02/04/06 — published segmentation and internal follow-up tasks.
// State and actor are provided by the existing locked business workspace.
import {activeParty} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const revision=x=>Number.isSafeInteger(x)&&x>=0;
function choices(x){need(Array.isArray(x)&&x.length>0&&x.length<=100);const seen=new Set();for(const v of x){need(exact(v,['id','label'])&&id(v.id)&&txt(v.label,120)&&!seen.has(v.id));seen.add(v.id)}}
export function validateCrmCatalogue(v){need(exact(v,['segments','taskKinds','priorities']));choices(v.segments);choices(v.taskKinds);choices(v.priorities);}
export function crmActivity(s,ctx,a,d,p){
 activeParty(s,d.partyId);
 if(a==='segment-set'){
  need(exact(d,['partyId','policyId','version','segmentId','expectedRevision','reason'])&&id(d.partyId)&&id(d.policyId)&&revision(d.version)&&revision(d.expectedRevision)&&(d.segmentId===null||id(d.segmentId))&&txt(d.reason,500));
  need(d.segmentId===null||p.value.segments.some(x=>x.id===d.segmentId),'CONFIGURATION_REQUIRED');
  const rows=s.segments??=[];let row=rows.find(x=>x.partyId===d.partyId&&x.policyId===p.id);
  need((row?.revision??0)===d.expectedRevision,'STALE_REVISION');
  if(!row){row={partyId:d.partyId,policyId:p.id,revision:0,segmentId:null,history:[]};rows.push(row)}
  need(row.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');
  const before={segmentId:row.segmentId,version:row.version??null};
  row.segmentId=d.segmentId;row.version=p.version;row.revision++;
  row.history.push({before,segmentId:d.segmentId,version:p.version,revision:row.revision,reason:d.reason,actorId:ctx.actorId,at:ctx.now});
  return {status:'UPDATED',partyId:d.partyId,revision:row.revision};
 }
 if(a==='task-create'){
  need(exact(d,['id','partyId','policyId','version','kindId','priorityId','title','dueAt'])&&[d.id,d.partyId,d.policyId,d.kindId,d.priorityId].every(id)&&revision(d.version)&&txt(d.title,200)&&iso(d.dueAt)&&d.dueAt>=ctx.now);
  need(p.value.taskKinds.some(x=>x.id===d.kindId)&&p.value.priorities.some(x=>x.id===d.priorityId),'CONFIGURATION_REQUIRED');
  const rows=s.crmTasks??=[];need(!rows.some(x=>x.id===d.id),'ALREADY_EXISTS');
  rows.push({...d,status:'open',revision:1,createdBy:ctx.actorId,createdAt:ctx.now,history:[{status:'open',at:ctx.now,actorId:ctx.actorId}]});
  return {status:'CREATED',id:d.id,revision:1};
 }
 need(a==='task-update'&&exact(d,['id','partyId','expectedRevision','decision','dueAt','reason'])&&id(d.id)&&id(d.partyId)&&revision(d.expectedRevision)&&['complete','cancel','reschedule'].includes(d.decision)&&txt(d.reason,500));
 const row=(s.crmTasks??[]).find(x=>x.id===d.id&&x.partyId===d.partyId);need(row,'NOT_FOUND');
 need(row.revision===d.expectedRevision&&row.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');need(row.status==='open','INVALID_TRANSITION');
 const before={status:row.status,dueAt:row.dueAt};
 if(d.decision==='reschedule'){need(iso(d.dueAt)&&d.dueAt>=ctx.now);row.dueAt=d.dueAt;}else{need(d.dueAt===null);row.status=d.decision==='complete'?'completed':'cancelled'}
 row.revision++;row.history.push({before,status:row.status,dueAt:row.dueAt,revision:row.revision,at:ctx.now,actorId:ctx.actorId,reason:d.reason});
 return {status:'UPDATED',id:row.id,revision:row.revision};
}
export function crmActivityView(s,ctx,allowed){
 const active=x=>!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active');
 return {segments:(s.segments??[]).filter(x=>allowed(x.partyId)&&active(x)),crmTasks:(s.crmTasks??[]).filter(x=>allowed(x.partyId)&&active(x)).map(x=>({...x,overdue:x.status==='open'&&x.dueAt<ctx.now}))};
}
