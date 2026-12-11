import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const deny=reason=>({status:'rejected',reason}),digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const kinds={'naxa-hotel':{cleaning:['housekeeping','governor'],maintenance:['maintenance'],booking_conflict:['manager'],cash_review:['accountant','manager']},campus237:{lesson_recovery:['teacher','academic_supervisor'],admission_conflict:['admissions','director'],library_return:['librarian'],administrative_followup:['director','admissions']}};
const leads={'naxa-hotel':['manager'],campus237:['director','academic_supervisor']};
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
// Isolated SQLite task ledger. All identities, source events and completion evidence resolved by a trusted host.
export function openDuoTaskLab({filename,resolveSource,resolveStaff,resolveCompletion,clock=Date.now,initialSnapshot}={}){
 if(![resolveSource,resolveStaff,resolveCompletion,clock].every(f=>typeof f==='function'))throw Error('HOST_CONFIGURATION');
 const db=new DatabaseSync(filename);db.exec("PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS tasks(app TEXT,org TEXT,site TEXT,id TEXT,source TEXT,body TEXT NOT NULL,PRIMARY KEY(app,org,site,id),UNIQUE(app,org,site,source)); CREATE TABLE IF NOT EXISTS events(app TEXT,org TEXT,site TEXT,id TEXT,digest TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(app,org,site,id)); CREATE TABLE IF NOT EXISTS reminders(app TEXT,org TEXT,site TEXT,task TEXT,version INTEGER,kind TEXT,body TEXT NOT NULL,PRIMARY KEY(app,org,site,task,version,kind)); CREATE TABLE IF NOT EXISTS briefings(app TEXT,org TEXT,site TEXT,day TEXT,slot TEXT,body TEXT NOT NULL,PRIMARY KEY(app,org,site,day,slot))");
 // Only server-owned snapshots from a scoped PostgreSQL transaction may be imported.
 const tables={tasks:['app','org','site','id','source','body'],events:['app','org','site','id','digest','body'],reminders:['app','org','site','task','version','kind','body'],briefings:['app','org','site','day','slot','body']};
 if(initialSnapshot!==undefined){
  if(filename!==':memory:'||!initialSnapshot||Object.keys(initialSnapshot).sort().join(',')!==Object.keys(tables).sort().join(','))throw Error('SNAPSHOT');
  db.exec('BEGIN');try{for(const [table,cols] of Object.entries(tables)){const rows=initialSnapshot[table];if(!Array.isArray(rows)||rows.length>10000)throw Error('SNAPSHOT_LIMIT');const stmt=db.prepare('INSERT INTO '+table+' VALUES('+cols.map(()=>'?').join(',')+')');for(const row of rows)stmt.run(...cols.map(k=>row[k]));}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');db.close();throw e}
 }
 const key=s=>[s.appId,s.organizationId,s.siteId],scope=s=>s&&Object.hasOwn(kinds,s.appId)&&uuid(s.organizationId)&&uuid(s.siteId),same=(s,x)=>scope(s)&&x?.appId===s.appId&&x.organizationId===s.organizationId&&x.siteId===s.siteId;
 const actorOK=(s,a)=>same(s,a)&&a.verified===true&&uuid(a.id)&&typeof a.role==='string';
 const lead=(s,a)=>actorOK(s,a)&&leads[s.appId].includes(a.role);
 const kindOK=(s,a,kind)=>lead(s,a)&&(a.role!=='academic_supervisor'||kind==='lesson_recovery');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec(v.status==='rejected'?'ROLLBACK':'COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(s,id)=>{const x=db.prepare('SELECT body FROM tasks WHERE app=? AND org=? AND site=? AND id=?').get(...key(s),id);return x?JSON.parse(x.body):null};
 const all=s=>db.prepare('SELECT body FROM tasks WHERE app=? AND org=? AND site=? ORDER BY id').all(...key(s)).map(x=>JSON.parse(x.body));
 const project=t=>({id:t.id,kind:t.kind,state:t.state,version:t.version,assigneeId:t.assigneeId,dueAt:t.dueAt});
 const activeStaff=(s,a)=>{const staff=resolveStaff(s,a.id);return same(s,staff)&&staff.verified===true&&staff.active===true&&staff.id===a.id&&staff.role===a.role};
 const sourceActive=(s,t)=>{const r=resolveSource(s,t.sourceId);return same(s,r)&&r.id===t.sourceId&&r.verified===true&&r.kind===t.kind&&r.state==='requires_action'};
 const owns=(s,a,t)=>t.assigneeId===a.id&&kinds[s.appId][t.kind].includes(a.role)&&activeStaff(s,a);
 const visible=(s,a)=>all(s).filter(t=>kindOK(s,a,t.kind)||owns(s,a,t));
 const summarize=(rows,now)=>({total:rows.length,open:rows.filter(t=>t.state==='open').length,assigned:rows.filter(t=>t.state==='assigned').length,inProgress:rows.filter(t=>t.state==='in_progress').length,completed:rows.filter(t=>t.state==='completed').length,overdue:rows.filter(t=>t.state!=='completed'&&t.dueAt<=now).length});
 return {
 ingest({scope:s,sourceId,taskId,actor}={}){
  if(!lead(s,actor)||!uuid(sourceId)||!uuid(taskId))return deny('SCOPE');
  return atomic(()=>{const source=resolveSource(s,sourceId);if(!same(s,source)||source.verified!==true||source.id!==sourceId||source.state!=='requires_action'||!Object.hasOwn(kinds[s.appId],source.kind)||!kindOK(s,actor,source.kind)||!Number.isSafeInteger(source.dueAt)||source.dueAt<0)return deny('SOURCE');
   const prior=db.prepare('SELECT body FROM tasks WHERE app=? AND org=? AND site=? AND source=?').get(...key(s),sourceId);if(prior){const t=JSON.parse(prior.body);return t.id===taskId?{status:'committed',task:project(t),replayed:true}:deny('SOURCE_ALREADY_LINKED')}
   if(read(s,taskId))return deny('TASK_COLLISION');const t={id:taskId,sourceId,kind:source.kind,state:'open',version:0,assigneeId:null,dueAt:source.dueAt};db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?)').run(...key(s),taskId,sourceId,JSON.stringify(t));return {status:'committed',task:project(t)}});
 },
 transition({scope:s,actor,taskId,event}={}){
  if(!actorOK(s,actor)||!uuid(taskId)||!uuid(event?.id)||!Number.isSafeInteger(event.expectedVersion)||!['assign','start','complete'].includes(event.action))return deny('SCOPE');
  return atomic(()=>{const t=read(s,taskId);if(!t)return deny('TASK');const isLead=kindOK(s,actor,t.kind),own=owns(s,actor,t);if(event.action==='assign'?!isLead:!own)return deny('PERMISSION');
   const h=digest([actor.id,taskId,event.action,event.expectedVersion,event.assigneeId??null,event.evidenceId??null]);const prior=db.prepare('SELECT digest,body FROM events WHERE app=? AND org=? AND site=? AND id=?').get(...key(s),event.id);if(prior)return prior.digest===h?{...JSON.parse(prior.body),replayed:true}:deny('EVENT_COLLISION');
   if(t.version!==event.expectedVersion||t.version>=Number.MAX_SAFE_INTEGER)return deny('VERSION');
   if(event.action!=='complete'&&!sourceActive(s,t))return deny('SOURCE_WITHDRAWN');
   const next={...t,version:t.version+1};
   if(event.action==='assign'){if(!['open','assigned'].includes(t.state)||!uuid(event.assigneeId))return deny('STATE');const staff=resolveStaff(s,event.assigneeId);if(!same(s,staff)||staff.verified!==true||staff.active!==true||staff.id!==event.assigneeId||!kinds[s.appId][t.kind].includes(staff.role))return deny('ASSIGNEE');next.assigneeId=staff.id;next.state='assigned'}
   if(event.action==='start'){if(t.state!=='assigned')return deny('STATE');next.state='in_progress'}
   if(event.action==='complete'){if(t.state!=='in_progress'||!uuid(event.evidenceId))return deny('STATE');const proof=resolveCompletion(s,event.evidenceId);if(!same(s,proof)||proof.verified!==true||proof.id!==event.evidenceId||proof.taskId!==taskId||proof.sourceId!==t.sourceId||proof.state!=='completed')return deny('EVIDENCE');next.state='completed'}
   db.prepare('UPDATE tasks SET body=? WHERE app=? AND org=? AND site=? AND id=?').run(JSON.stringify(next),...key(s),taskId);const result={status:'committed',task:project(next)};db.prepare('INSERT INTO events VALUES(?,?,?,?,?,?)').run(...key(s),event.id,h,JSON.stringify(result));return result});
 },
 actionOptions({scope:s,actor,staffRefs=[],evidenceRefs=[]}={}){
  if(!actorOK(s,actor)||(!lead(s,actor)&&!activeStaff(s,actor)))return deny('SCOPE');
  if(!Array.isArray(staffRefs)||!Array.isArray(evidenceRefs)||staffRefs.length>200||evidenceRefs.length>200)return deny('REFERENCES');
  const rows=visible(s,actor).filter(t=>t.state!=='completed').map(t=>{
   const options=[];
   if(sourceActive(s,t)&&kindOK(s,actor,t.kind)&&['open','assigned'].includes(t.state))for(const ref of new Set(staffRefs)){if(!uuid(ref))continue;const x=resolveStaff(s,ref);if(same(s,x)&&x.verified===true&&x.active===true&&x.id===ref&&kinds[s.appId][t.kind].includes(x.role))options.push({action:'assign',referenceId:ref})}
   if(sourceActive(s,t)&&owns(s,actor,t)&&t.state==='assigned')options.push({action:'start'});
   if(owns(s,actor,t)&&t.state==='in_progress')for(const ref of new Set(evidenceRefs)){if(!uuid(ref))continue;const x=resolveCompletion(s,ref);if(same(s,x)&&x.verified===true&&x.id===ref&&x.taskId===t.id&&x.sourceId===t.sourceId&&x.state==='completed')options.push({action:'complete',referenceId:ref})}
   return {id:t.id,kind:t.kind,state:t.state,version:t.version,dueAt:t.dueAt,options};
  });
  if(rows.length>200||rows.some(t=>t.options.length>200))return deny('LIMIT');
  return {status:'available',rows};
 },
 dashboard({scope:s,actor}={}){if(!actorOK(s,actor)||(!lead(s,actor)&&!activeStaff(s,actor)))return deny('SCOPE');const rows=visible(s,actor);return {status:'available',metrics:summarize(rows,clock()),tasks:rows.map(project)}},
 queueReminders({scope:s,actor}={}){if(!lead(s,actor))return deny('SCOPE');return atomic(()=>{let queued=0;const now=clock();for(const t of all(s)){if(!sourceActive(s,t)||!kindOK(s,actor,t.kind)||!t.assigneeId||t.state==='completed'||t.dueAt>now)continue;const staff=resolveStaff(s,t.assigneeId);if(!same(s,staff)||staff.verified!==true||staff.active!==true||staff.id!==t.assigneeId||!kinds[s.appId][t.kind].includes(staff.role))continue;const notice={taskId:t.id,recipientId:t.assigneeId,kind:'overdue',status:'queued',deliveryConfirmed:false};queued+=db.prepare('INSERT OR IGNORE INTO reminders VALUES(?,?,?,?,?,?,?)').run(...key(s),t.id,t.version,'overdue',JSON.stringify(notice)).changes}return {status:'committed',queued,deliveryConfirmed:false}})},
 pendingReminders({scope:s,actor}={}){
  if(!lead(s,actor))return deny('SCOPE');
  const rows=db.prepare('SELECT task,version,body FROM reminders WHERE app=? AND org=? AND site=? ORDER BY task,version').all(...key(s)),notices=[];
  for(const row of rows){const t=read(s,row.task),n=JSON.parse(row.body);if(!t||!sourceActive(s,t)||!kindOK(s,actor,t.kind)||t.version!==row.version||t.state==='completed'||t.dueAt>clock()||t.assigneeId!==n.recipientId)continue;const staff=resolveStaff(s,t.assigneeId);if(!same(s,staff)||staff.verified!==true||staff.active!==true||staff.id!==t.assigneeId||!kinds[s.appId][t.kind].includes(staff.role))continue;
   notices.push({dedupeKey:digest([...key(s),t.id,t.version,'overdue']),taskId:t.id,version:t.version,recipientId:t.assigneeId,template:'task_overdue',deliveryConfirmed:false});
  }
  if(notices.length>200)return deny('LIMIT');return {status:'available',notices};
 },
 prepareBriefing({scope:s,actor,businessDate,slot}={}){if(!lead(s,actor)||actor.role==='academic_supervisor'||!date(businessDate)||!['morning','evening'].includes(slot))return deny('SCOPE');return atomic(()=>{const now=clock();const prior=db.prepare('SELECT body FROM briefings WHERE app=? AND org=? AND site=? AND day=? AND slot=?').get(...key(s),businessDate,slot);if(prior)return {status:'committed',report:JSON.parse(prior.body),replayed:true};const report={businessDate,slot,asOf:now,metrics:summarize(all(s),now),deliveryConfirmed:false};db.prepare('INSERT INTO briefings VALUES(?,?,?,?,?,?)').run(...key(s),businessDate,slot,JSON.stringify(report));return {status:'committed',report}})},
 exportSnapshot(){return Object.fromEntries(Object.entries(tables).map(([table,cols])=>[table,db.prepare('SELECT * FROM '+table+' ORDER BY '+cols.slice(0,-1).join(',')).all()]))},
 close(){db.close()}
 };
}

// Explicit lab host adapter. Select a verified role only; never accept browser-supplied actor or scope.
export function createDuoTaskDashboardLabSource(lab,{clock=Date.now}={}){
 return a=>{const s=a?.scope,permission=s?.appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read',roles=a?.eligible.get(permission)?.roles??[];if(!s||!Object.hasOwn(kinds,s.appId)||a.session.expiresAt<=clock()||!roles.length)throw Error('SCOPE');
 const role=[...leads[s.appId],...Object.values(kinds[s.appId]).flat()].find(r=>roles.includes(r));if(!role)throw Error('SCOPE');
 return {...lab.dashboard({scope:s,actor:{...s,id:a.session.userId,role,verified:true}}),scope:{...s}};
 };
}

 // Explicit lab-only port. The caller supplies references from trusted scoped repositories, never client identity.
 export function createDuoTaskActionsLab(lab,{listStaff=()=>[],listEvidence=()=>[],clock=Date.now}={}){
  const context=a=>{const s=a?.scope,p=s?.appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read',roles=a?.eligible.get(p)?.roles??[];if(!s||!Object.hasOwn(kinds,s.appId)||a.session.expiresAt<=clock())throw Error('SCOPE');const role=[...leads[s.appId],...Object.values(kinds[s.appId]).flat()].find(r=>roles.includes(r));if(!role)throw Error('SCOPE');return {scope:s,actor:{...s,id:a.session.userId,role,verified:true}}};
  return {
   async list(a){const ctx=context(a);const staffRefs=await listStaff(ctx),evidenceRefs=await listEvidence(ctx);if(a.session.expiresAt<=clock())throw Error('SCOPE');return {...lab.actionOptions({...ctx,staffRefs,evidenceRefs}),scope:{...ctx.scope}}},
   execute(a,{taskId,eventId,action,expectedVersion,referenceId}){const ctx=context(a);return lab.transition({...ctx,taskId,event:{id:eventId,action,expectedVersion,...(action==='assign'?{assigneeId:referenceId}:action==='complete'?{evidenceId:referenceId}:{})}})}
  };
 }

// Explicit scheduler entry point; no implicit cron, no real notification delivery. All ports are host-owned.
export async function runDuoTaskCycle({lab,scope,actor,listSources,enqueueNotice,businessDate,slot}={}){
 if(typeof listSources!=='function'||typeof enqueueNotice!=='function'||!scope||!Object.hasOwn(kinds,scope.appId)||!uuid(scope.organizationId)||!uuid(scope.siteId)||actor?.verified!==true||!uuid(actor.id)||actor.appId!==scope.appId||actor.organizationId!==scope.organizationId||actor.siteId!==scope.siteId||!leads[scope.appId].includes(actor.role)||!date(businessDate)||!['morning','evening'].includes(slot)||actor.role==='academic_supervisor')return deny('SCOPE');
 const ctx={scope,actor},refs=await listSources(ctx);
 if(!Array.isArray(refs)||refs.length>200||!refs.every(uuid))return deny('REFERENCES');
 let ingested=0,existing=0,rejected=0;
 for(const sourceId of new Set(refs)){const h=digest([scope.appId,scope.organizationId,scope.siteId,sourceId]),taskId=h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
  const r=lab.ingest({...ctx,sourceId,taskId});if(r.status==='committed'){if(r.replayed)existing++;else ingested++}else if(r.reason==='SOURCE_ALREADY_LINKED')existing++;else rejected++;
 }
 const queued=lab.queueReminders(ctx),report=lab.prepareBriefing({...ctx,businessDate,slot}),pending=lab.pendingReminders(ctx);
 if(queued.status!=='committed'||report.status!=='committed'||pending.status!=='available')return {status:'review_required',ingested,existing,rejected,deliveryConfirmed:false};
 let handedOff=0,review=0;
 for(const n of pending.notices){try{const r=await enqueueNotice({...scope,...n});if(r?.dedupeKey===n.dedupeKey&&['queued','pending','accepted'].includes(r.status))handedOff++;else review++}catch{review++}}
 return {status:rejected||review?'review_required':'committed',ingested,existing,rejected,queued:queued.queued,handedOff,review,briefing:report.report,deliveryConfirmed:false};
}
