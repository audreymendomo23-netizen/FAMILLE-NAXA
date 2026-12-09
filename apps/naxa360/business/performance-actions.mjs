// PERF-07: internal performance alerts, controlled escalation and deterministic scenarios.
// No external notification, automatic escalation, statistical confidence or HR decision.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const ranks=['commercial','supervisor','manager','director'];
export function validatePerformanceActions(v){
 need(exact(v,['paceKind','pacePolicyId','paceVersion','steps','scenarioBps'])&&['personal-pace','collective-pace'].includes(v.paceKind)&&id(v.pacePolicyId)&&uint(v.paceVersion)&&v.paceVersion>0&&Array.isArray(v.steps)&&v.steps.length>=1&&v.steps.length<=3);
 let last=-1;const actors=new Set();for(const s of v.steps){need(exact(s,['actorId','profile','delayHours'])&&id(s.actorId)&&!actors.has(s.actorId)&&ranks.indexOf(s.profile)>last&&uint(s.delayHours)&&s.delayHours>=1&&s.delayHours<=8760);last=ranks.indexOf(s.profile);actors.add(s.actorId)}
 need(v.paceKind==='personal-pace'?v.steps.length===1&&v.steps[0].profile==='commercial':v.steps[0].profile!=='commercial');
 const b=v.scenarioBps;need(exact(b,['low','central','high'])&&[b.low,b.central,b.high].every(x=>uint(x)&&x<=100000)&&b.low<=b.central&&b.central<=b.high);
}
function entitled(ctx,step){need(step&&step.actorId===ctx.actorId&&ctx.capabilities.includes(step.profile),'FORBIDDEN')}
function requireSource(r){if(r?.status==='FORBIDDEN')throw Error('FORBIDDEN');need(r?.status==='OK','DATA_UNAVAILABLE');return r}
function getAlert(s,id){const row=(s.performanceAlerts??[]).find(x=>x.id===id);need(row,'NOT_FOUND');return row}
function current(row,p){need(row.policyId===p.id&&row.version===p.version,'CONFIGURATION_REQUIRED');return p.value.steps[row.stage]}
export async function checkAlertAccess(s,ctx,a,d,p,read){
 const v=p.value;
 if(a==='performance-alert-register'||a==='performance-scenarios'){
  need(exact(d,a==='performance-alert-register'?['id','policyId','version','asOf','knownAt']:['policyId','version','asOf','knownAt'])&&(a!=='performance-alert-register'||id(d.id))&&iso(d.asOf)&&iso(d.knownAt));
  entitled(ctx,v.steps[0]);return requireSource(await read(ctx,p,v.steps[0],d.asOf,d.knownAt));
 }
 if(a==='performance-alert-update'){
  need(exact(d,['id','policyId','version','expectedRevision','decision','reason','plan'])&&id(d.id)&&uint(d.expectedRevision)&&['acknowledge','plan','complete','escalate'].includes(d.decision)&&txt(d.reason,500)&&(d.plan===null||exact(d.plan,['description','dueAt'])&&txt(d.plan.description,1000)&&iso(d.plan.dueAt)));
  const row=getAlert(s,d.id),step=current(row,p);entitled(ctx,step);
  return requireSource(await read(ctx,p,step,row.asOf,row.knownAt));
 }
 throw Error('INVALID_INPUT');
}
export function scenarioForecast(r,p){
 if(!r.currentDailyPace||!r.remainingWorkingDays&&r.remainingWorkingDays!==0)return {status:'DATA_UNAVAILABLE'};
 const n=BigInt(r.currentDailyPace.numerator),d=BigInt(r.currentDailyPace.denominator),actual=BigInt(r.actual),left=BigInt(r.remainingWorkingDays);
 need(d>0n&&n>=0n&&left>=0n,'DATA_UNAVAILABLE');
 const results=Object.fromEntries(Object.entries(p.value.scenarioBps).map(([k,b])=>[k,{numerator:(actual*d*10000n+n*left*BigInt(b)).toString(),denominator:(d*10000n).toString(),paceMultiplierBps:b}]));
 return {status:'OK',classification:'DETERMINISTIC_SCENARIOS',confidence:'NOT_ESTIMATED',actual:r.actual,target:r.target,metric:r.metric,currency:r.currency,asOf:r.asOf,knownAt:r.knownAt,coverageId:r.coverageId,scenarios:results};
}
const due=(now,h)=>new Date(Date.parse(now)+h*3600000).toISOString();
export function alertCommand(s,ctx,a,d,p,r){
 const v=p.value,rows=s.performanceAlerts??=[];
 if(a==='performance-alert-register'){
  if(!['BELOW_CONFIGURED_BASELINE','CLOSED_BELOW_TARGET'].includes(r.alert))return {status:'NO_ALERT'};
  need(!rows.some(x=>x.id===d.id||x.policyId===p.id&&x.version===p.version&&x.asOf===d.asOf),'ALREADY_EXISTS');
  const row={id:d.id,policyId:p.id,version:p.version,asOf:d.asOf,knownAt:d.knownAt,stage:0,revision:1,status:'open',enteredAt:ctx.now,dueAt:due(ctx.now,v.steps[0].delayHours),observation:{alert:r.alert,actual:r.actual,target:r.target,coverageId:r.coverageId,metric:r.metric,currency:r.currency},history:[{decision:'created',actorId:ctx.actorId,at:ctx.now}]};
  rows.push(row);return {status:'CREATED',id:row.id,revision:1};
 }
 const row=getAlert(s,d.id),step=current(row,p);entitled(ctx,step);need(row.revision===d.expectedRevision&&row.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');need(row.status!=='completed','INVALID_TRANSITION');
 if(d.decision==='acknowledge'){need(row.status==='open'&&d.plan===null,'INVALID_TRANSITION');row.status='acknowledged'}
 if(d.decision==='plan'){need(['acknowledged','planned'].includes(row.status)&&d.plan&&d.plan.dueAt>=ctx.now,'INVALID_TRANSITION');row.status='planned';row.plan=d.plan}
 if(d.decision==='complete'){need(row.status==='planned'&&d.plan===null,'INVALID_TRANSITION');row.status='completed'}
 if(d.decision==='escalate'){need(d.plan===null&&ctx.now>=row.dueAt&&row.stage+1<v.steps.length,'INVALID_TRANSITION');row.stage++;row.status='open';row.enteredAt=ctx.now;row.dueAt=due(ctx.now,v.steps[row.stage].delayHours);delete row.plan}
 row.revision++;row.history.push({decision:d.decision,actorId:ctx.actorId,at:ctx.now,reason:d.reason,...(d.plan?{plan:d.plan}:{})});return {status:'UPDATED',id:row.id,revision:row.revision};
}
export async function listAlerts(s,ctx,d,p,read){
 need(exact(d,['policyId','version','afterId'])&&(d.afterId===null||id(d.afterId)));
 const steps=p.value.steps;need(steps.some(x=>x.actorId===ctx.actorId&&ctx.capabilities.includes(x.profile)),'FORBIDDEN');
 const rows=(s.performanceAlerts??[]).filter(x=>x.policyId===p.id&&x.version===p.version&&steps[x.stage]?.actorId===ctx.actorId&&ctx.capabilities.includes(steps[x.stage].profile)&&(d.afterId===null||x.id>d.afterId)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).slice(0,21);
 const visible=[];for(const row of rows.slice(0,20)){const r=await read(ctx,p,steps[row.stage],row.asOf,row.knownAt);if(r?.status==='OK')visible.push({...row,canEscalate:row.status!=='completed'&&row.stage+1<steps.length&&ctx.now>=row.dueAt})}
 return {status:'OK',alerts:visible,nextAfterId:rows.length>20?rows[19].id:null};
}
