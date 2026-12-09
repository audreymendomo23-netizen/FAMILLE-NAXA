import {DatabaseSync} from 'node:sqlite';
import {schoolService} from '../src/school-service.mjs';
import {libraryReservation} from '../src/library-reservation.mjs';
import {prepareBoardingAssignment} from '../src/boarding-assignment.mjs';
import {schoolMealStock} from '../src/meal-stock.mjs';
const deny=reason=>({status:'rejected',reason});
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
export function openServicesP04Lab({filename,clock=Date.now,failBeforeCommit=false}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS resources(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS queues(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS lodgings(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS served(school TEXT NOT NULL,meal TEXT NOT NULL,student TEXT NOT NULL,PRIMARY KEY(school,meal,student)); CREATE TABLE IF NOT EXISTS events(school TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(school,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();if(r.status==='committed'&&failBeforeCommit)throw Error('INJECTED_FAILURE');db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(school,ref)=>{const r=db.prepare('SELECT body FROM resources WHERE school=? AND id=?').get(school,ref);return r?JSON.parse(r.body):null};
 const all=(t,s)=>db.prepare('SELECT body FROM '+t+' WHERE school=? ORDER BY rowid').all(s).map(x=>JSON.parse(x.body));
 const allowed=(s,a,e)=>id(s)&&a?.verified===true&&a.schoolId===s&&id(a.id)&&id(e);
 const seen=(s,e)=>db.prepare('SELECT id FROM events WHERE school=? AND id=?').get(s,e);
 const log=(s,e)=>db.prepare('INSERT INTO events VALUES(?,?)').run(s,e);
 const save=(s,r)=>db.prepare('UPDATE resources SET body=? WHERE school=? AND id=?').run(JSON.stringify(r),s,r.id);
 return {
 seed(r){if(!id(r?.schoolId)||!id(r.id))throw Error('FIXTURE');db.prepare('INSERT INTO resources VALUES(?,?,?)').run(r.schoolId,r.id,JSON.stringify(r))},
 reserve({title,student,actor,request}={}){
  if(!allowed(title?.schoolId,actor,request?.id))return deny('SCOPE');return atomic(()=>{const school=title.schoolId;if(seen(school,request.id))return deny('REPLAY');const r=libraryReservation({title,student,actor,request,queue:all('queues',school).filter(q=>q.titleId===title.id),now:clock()});if(r.status!=='ready_for_server_queue')return r;
   db.prepare('INSERT INTO queues VALUES(?,?,?)').run(school,request.id,JSON.stringify({id:request.id,schoolId:school,titleId:title.id,studentId:student.id,status:'waiting'}));log(school,request.id);return {status:'committed',position:r.indicativePosition,allocationConfirmed:false};
  });
 },
 library({schoolId,actor,student,event}={}){
  if(!allowed(schoolId,actor,event?.id))return deny('SCOPE');return atomic(()=>{if(seen(schoolId,event.id))return deny('REPLAY');const resource=read(schoolId,event.resourceId),r=schoolService({schoolId,actor,student,resource,event,seenIds:[]});if(r.status!=='ready_for_server_transaction'||!['lend_book','return_book'].includes(r.action))return deny(r.reason??'ACTION');
   if(r.action==='lend_book'){const first=all('queues',schoolId).find(q=>q.titleId===resource.titleId&&q.status==='waiting');if(first&&first.studentId!==student.id)return deny('QUEUE_PRIORITY');if(first)db.prepare('UPDATE queues SET body=? WHERE school=? AND id=?').run(JSON.stringify({...first,status:'fulfilled'}),schoolId,first.id)}
   const next={...resource,version:resource.version+1,status:r.action==='lend_book'?'on_loan':'available',borrowerId:r.action==='lend_book'?student.id:null,loanId:r.action==='lend_book'?event.id:null,dueAt:r.dueAt};save(schoolId,next);log(schoolId,event.id);return {status:'committed',state:next.status};
  });
 },
 boarding({bed,student,actor,request}={}){
  if(!allowed(bed?.schoolId,actor,request?.id))return deny('SCOPE');return atomic(()=>{const school=bed.schoolId;if(seen(school,request.id))return deny('REPLAY');const r=prepareBoardingAssignment({bed,student,actor,request,existing:all('lodgings',school),online:true});if(r.status!=='ready_for_server_transaction')return r;
   db.prepare('INSERT INTO lodgings VALUES(?,?,?)').run(school,request.id,JSON.stringify({...r,id:request.id,status:'confirmed'}));log(school,request.id);return {status:'committed'};
  });
 },
 meal({meal,student,actor,event,recipe,entitlement}={}){
  if(!allowed(meal?.schoolId,actor,event?.id)||!id(student?.id)||!Array.isArray(recipe)||!recipe.length)return deny('SCOPE');return atomic(()=>{const school=meal.schoolId;if(seen(school,event.id)||db.prepare('SELECT meal FROM served WHERE school=? AND meal=? AND student=?').get(school,meal.id,student.id))return deny('REPLAY');
   const ingredients=recipe.map(x=>{const i=read(school,x.itemId);return i&&{...i,itemId:i.id,requiredMilli:x.requiredMilli,recipeVersion:meal.recipeVersion}});
   const r=schoolMealStock({meal,student,actor,event,ingredients,entitlement});if(r.status!=='ready_for_atomic_server_transaction')return r;
   for(const c of r.changes){const i=read(school,c.itemId);save(school,{...i,availableMilli:i.availableMilli-c.debitMilli,version:i.version+1})}
   db.prepare('INSERT INTO served VALUES(?,?,?)').run(school,meal.id,student.id);log(school,event.id);return {status:'committed',served:true,paymentConfirmed:false};
  });
 },inspect(school){return {resources:all('resources',school),queues:all('queues',school),lodgings:all('lodgings',school)}},close(){db.close()}
 }
}
