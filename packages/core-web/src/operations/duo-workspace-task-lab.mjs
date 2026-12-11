import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const deny=reason=>({status:'rejected',reason}),digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const kinds={'naxa-hotel':{cleaning:['housekeeping','governor'],maintenance:['maintenance'],booking_conflict:['manager'],cash_review:['accountant','manager']},campus237:{lesson_recovery:['teacher','academic_supervisor'],admission_conflict:['admissions','director'],library_return:['librarian'],administrative_followup:['director','admissions']}};
const leads={'naxa-hotel':['manager'],campus237:['director','academic_supervisor']};
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
// Isolated SQLite task ledger. All identities, source events and completion evidence resolved by a trusted host.
export function openDuoTaskLab({filename,resolveSource,resolveStaff,resolveCompletion,clock=Date.now}={}){
 if(![resolveSource,resolveStaff,resolveCompletion,clock].every(f=>typeof f==='function'))throw Error('HOST_CONFIGURATION');
 const db=new DatabaseSync(filename);db.exec("PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS tasks(app TEXT,org TEXT,site TEXT,id TEXT,source TEXT,body TEXT NOT NULL,PRIMARY KEY(app,org,site,id),UNIQUE(app,org,site,source)); CREATE TABLE IF NOT EXISTS events(app TEXT,org TEXT,site TEXT,id TEXT,digest TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(app,org,site,id)); CREATE TABLE IF NOT EXISTS reminders(app TEXT,org TEXT,site TEXT,task TEXT,version INTEGER,kind TEXT,body TEXT NOT NULL,PRIMARY KEY(app,org,site,task,version,kind)); CREATE TABLE IF NOT EXISTS briefings(app TEXT,org TEXT,site TEXT,day TEXT,slot TEXT,body TEXT NOT NULL,PRIMARY KEY(app,org,site,day,slot))");
 const key=s=>[s.appId,s.organizationId,s.siteId],scope=s=>s&&Object.hasOwn(kinds,s.appId)&&uuid(s.organizationId)&&uuid(s.siteId),same=(s,x)=>scope(s)&&x?.appId===s.appId&&x.organizationId===s.organizationId&&x.siteId===s.siteId;
 const actorOK=(s,a)=>same(s,a)&&a.verified===true&&uuid(a.id)&&typeof a.role==='string';
 const lead=(s,a)=>actorOK(s,a)&&leads[s.appId].includes(a.role);
 const kindOK=(s,a,kind)=>lead(s,a)&&(a.role!=='academic_supervisor'||kind==='lesson_recovery');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec(v.status==='rejected'?'ROLLBACK':'COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(s,id)=>{const x=db.prepare('SELECT body FROM tasks WHERE app=? AND org=? AND site=? AND id=?').get(...key(s),id);return x?JSON.parse(x.body):null};
 const all=s=>db.prepare('SELECT body FROM tasks WHERE app=? AND org=? AND site=? ORDER BY id').all(...key(s)).map(x=>JSON.parse(x.body));
 const project=t=>({id:t.id,kind:t.kind,state:t.state,version:t.version,assigneeId:t.assigneeId,dueAt:t.dueAt});
 const activeStaff=(s,a)=>{const staff=resolveStaff(s,a.id);return same(s,staff)&&staff.verified===true&&staff.active===true&&staff.id===a.id&&staff.role===a.role};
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
   const next={...t,version:t.version+1};
   if(event.action==='assign'){if(!['open','assigned'].includes(t.state)||!uuid(event.assigneeId))return deny('STATE');const staff=resolveStaff(s,event.assigneeId);if(!same(s,staff)||staff.verified!==true||staff.active!==true||staff.id!==event.assigneeId||!kinds[s.appId][t.kind].includes(staff.role))return deny('ASSIGNEE');next.assigneeId=staff.id;next.state='assigned'}
   if(event.action==='start'){if(t.state!=='assigned')return deny('STATE');next.state='in_progress'}
   if(event.action==='complete'){if(t.state!=='in_progress'||!uuid(event.evidenceId))return deny('STATE');const proof=resolveCompletion(s,event.evidenceId);if(!same(s,proof)||proof.verified!==true||proof.id!==event.evidenceId||proof.taskId!==taskId||proof.sourceId!==t.sourceId||proof.state!=='completed')return deny('EVIDENCE');next.state='completed'}
   db.prepare('UPDATE tasks SET body=? WHERE app=? AND org=? AND site=? AND id=?').run(JSON.stringify(next),...key(s),taskId);const result={status:'committed',task:project(next)};db.prepare('INSERT INTO events VALUES(?,?,?,?,?,?)').run(...key(s),event.id,h,JSON.stringify(result));return result});
 },
 dashboard({scope:s,actor}={}){if(!actorOK(s,actor)||(!lead(s,actor)&&!activeStaff(s,actor)))return deny('SCOPE');const rows=visible(s,actor);return {status:'available',metrics:summarize(rows,clock()),tasks:rows.map(project)}},
 queueReminders({scope:s,actor}={}){if(!lead(s,actor))return deny('SCOPE');return atomic(()=>{let queued=0;const now=clock();for(const t of all(s)){if(!kindOK(s,actor,t.kind)||!t.assigneeId||t.state==='completed'||t.dueAt>now)continue;const staff=resolveStaff(s,t.assigneeId);if(!same(s,staff)||staff.verified!==true||staff.active!==true||staff.id!==t.assigneeId||!kinds[s.appId][t.kind].includes(staff.role))continue;const notice={taskId:t.id,recipientId:t.assigneeId,kind:'overdue',status:'queued',deliveryConfirmed:false};queued+=db.prepare('INSERT OR IGNORE INTO reminders VALUES(?,?,?,?,?,?,?)').run(...key(s),t.id,t.version,'overdue',JSON.stringify(notice)).changes}return {status:'committed',queued,deliveryConfirmed:false}})},
 prepareBriefing({scope:s,actor,businessDate,slot}={}){if(!lead(s,actor)||actor.role==='academic_supervisor'||!date(businessDate)||!['morning','evening'].includes(slot))return deny('SCOPE');return atomic(()=>{const now=clock();const prior=db.prepare('SELECT body FROM briefings WHERE app=? AND org=? AND site=? AND day=? AND slot=?').get(...key(s),businessDate,slot);if(prior)return {status:'committed',report:JSON.parse(prior.body),replayed:true};const report={businessDate,slot,asOf:now,metrics:summarize(all(s),now),deliveryConfirmed:false};db.prepare('INSERT INTO briefings VALUES(?,?,?,?,?,?)').run(...key(s),businessDate,slot,JSON.stringify(report));return {status:'committed',report}})},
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
