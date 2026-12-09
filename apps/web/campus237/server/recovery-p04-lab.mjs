import {DatabaseSync} from 'node:sqlite';
import {teacherSession} from '../src/teacher-session.mjs';
import {learningRecovery} from '../src/learning-recovery.mjs';
import {parentAccess} from '../src/parent-access.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const deny=reason=>({status:'rejected',reason});
// Lab uses verified staff and authoritative replacement session evidence from host.
export function openRecoveryP04Lab({filename,resolveReplacement=()=>null,resolveDelivery=()=>null,failBeforeTask=false}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS lessons(school TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS recoveries(school TEXT NOT NULL,lesson TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,lesson)); CREATE TABLE IF NOT EXISTS completed(school TEXT NOT NULL,replacement TEXT NOT NULL,lesson TEXT NOT NULL,PRIMARY KEY(school,replacement)); CREATE TABLE IF NOT EXISTS audit(school TEXT NOT NULL,event TEXT NOT NULL,lesson TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,event))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(table,school,ref)=>{const column=table==='lessons'?'id':'lesson',r=db.prepare('SELECT body,version FROM '+table+' WHERE school=? AND '+column+'=?').get(school,ref);if(!r)return null;const v=JSON.parse(r.body);if(v.version!==r.version)throw Error('VERSION');return v};
 const scope=(school,actor,event)=>id(school)&&id(actor?.id)&&actor.verified===true&&actor.schoolId===school&&id(event?.id)&&Number.isSafeInteger(event.at)&&event.at>=0;
 const seen=(school,e)=>db.prepare('SELECT event FROM audit WHERE school=? AND event=?').get(school,e);
 const log=(school,e,lesson,actor,kind)=>db.prepare('INSERT INTO audit VALUES(?,?,?,?)').run(school,e.id,lesson.id,JSON.stringify({kind,actorId:actor.id,at:e.at,reasonRef:e.reasonRef??e.reasonReference??null}));
 return {
  seed(lesson){if(!id(lesson?.schoolId)||!id(lesson.id)||!Number.isSafeInteger(lesson.durationMinutes)||lesson.durationMinutes<1||lesson.version!==0)throw Error('FIXTURE');db.prepare('INSERT INTO lessons VALUES(?,?,?,?)').run(lesson.schoolId,lesson.id,0,JSON.stringify(lesson))},
  transition({schoolId,lessonId,actor,event}={}){
   if(!scope(schoolId,actor,event)||!id(lessonId))return deny('SCOPE');
   return atomic(()=>{if(seen(schoolId,event.id))return deny('REPLAY');const lesson=read('lessons',schoolId,lessonId);if(!lesson||lesson.version>=Number.MAX_SAFE_INTEGER)return deny('LESSON');
    const r=teacherSession({lesson,actor,event});if(r.status!=='ready_for_server_transaction')return r;
    let missed=r.to==='not_delivered'?lesson.durationMinutes:0;
    if(event.action==='finish'){const delivery=resolveDelivery(schoolId,lessonId);if(!delivery||delivery.verified!==true||delivery.schoolId!==schoolId||delivery.lessonId!==lessonId||!Number.isSafeInteger(delivery.deliveredMinutes)||delivery.deliveredMinutes<0||delivery.deliveredMinutes>lesson.durationMinutes)return deny('DELIVERY_EVIDENCE');missed=lesson.durationMinutes-delivery.deliveredMinutes;}
    const state=event.action==='finish'&&missed>0?(missed===lesson.durationMinutes?'not_delivered':'partially_delivered'):r.to;
    const next={...lesson,state,version:lesson.version+1,updatedAt:r.at,replacementId:r.replacementId,plannedStart:r.newStart??lesson.plannedStart};
    db.prepare('UPDATE lessons SET version=?,body=? WHERE school=? AND id=? AND version=?').run(next.version,JSON.stringify(next),schoolId,lessonId,lesson.version);
    if(missed>0){
     if(failBeforeTask)throw Error('INJECTED_TASK_FAILURE');
     const recovery={id:'recovery:'+lessonId,lessonId,schoolId,version:0,state:'open',minutesRecovered:0,completedLessonIds:[],missingMinutes:missed,createdAt:event.at};
     db.prepare('INSERT INTO recoveries VALUES(?,?,?,?)').run(schoolId,lessonId,0,JSON.stringify(recovery));
    }
    log(schoolId,event,lesson,actor,state);return {status:'committed',state:next.state,version:next.version,recoveryCreated:missed>0};
   });
  },
  recover({schoolId,lessonId,actor,event}={}){
   if(!scope(schoolId,actor,event)||!id(lessonId))return deny('SCOPE');
   return atomic(()=>{if(seen(schoolId,event.id))return deny('REPLAY');const lesson=read('lessons',schoolId,lessonId),recovery=read('recoveries',schoolId,lessonId);
    if(!lesson||!recovery||recovery.version>=Number.MAX_SAFE_INTEGER||event.at<recovery.createdAt||event.at<=(recovery.updatedAt??-1))return deny('RECOVERY');
    const e={...event};if(['schedule','complete'].includes(e.action)){
     const replacement=resolveReplacement(schoolId,e.replacementLessonId);
     if(!replacement||replacement.id!==e.replacementLessonId||replacement.schoolId!==schoolId||replacement.classId!==lesson.classId||replacement.subjectId!==lesson.subjectId||replacement.verified!==true)return deny('REPLACEMENT_SCOPE');
     e.assignmentVerified=replacement.assignmentVerified===true;e.deliveryVerified=replacement.state==='completed'&&replacement.deliveryVerified===true;
     if(e.action==='complete'){e.deliveredMinutes=replacement.deliveredMinutes;if(!e.deliveryVerified||db.prepare('SELECT replacement FROM completed WHERE school=? AND replacement=?').get(schoolId,e.replacementLessonId))return deny('DELIVERY_OR_REUSE')}
    }
    const r=learningRecovery({lesson:{...lesson,missingMinutes:recovery.missingMinutes},recovery,actor,event:e});if(r.status!=='ready_for_server_transaction')return r;
    const next={...recovery,state:r.to,version:recovery.version+1,updatedAt:event.at,minutesRecovered:r.minutesRecovered,remainingMinutes:r.remainingMinutes,completedLessonIds:r.completedLessonIds??recovery.completedLessonIds,replacementLessonId:r.replacementLessonId??null,reasonRef:r.reasonRef??null};
    if(e.action==='complete')db.prepare('INSERT INTO completed VALUES(?,?,?)').run(schoolId,e.replacementLessonId,lessonId);
    db.prepare('UPDATE recoveries SET version=?,body=? WHERE school=? AND lesson=? AND version=?').run(next.version,JSON.stringify(next),schoolId,lessonId,recovery.version);log(schoolId,event,lesson,actor,'recovery_'+r.to);return {status:'committed',state:next.state,version:next.version,remainingMinutes:r.remainingMinutes};
   });
  },
  parentView({context,child,lessonId,assignment,now}={}){
   if(!parentAccess(context,'teacher_status',child,now)||!assignment||assignment.verified!==true||assignment.schoolId!==child.schoolId||assignment.studentId!==child.id||!id(lessonId))return deny('SCOPE');
   const lesson=read('lessons',child.schoolId,lessonId);if(!lesson||lesson.classId!==assignment.classId)return deny('SCOPE');
   const r=read('recoveries',child.schoolId,lessonId);return {status:'available',lessonId,state:lesson.state==='absence_reported'?'pending_verification':lesson.state,plannedStart:lesson.plannedStart??null,updatedAt:lesson.updatedAt,recovery:r?{state:r.state,minutesRecovered:r.minutesRecovered,remainingMinutes:r.missingMinutes-r.minutesRecovered}:null};
  },
  inspect(school,lesson){return {lesson:read('lessons',school,lesson),recovery:read('recoveries',school,lesson),events:db.prepare('SELECT body FROM audit WHERE school=? AND lesson=?').all(school,lesson).map(x=>JSON.parse(x.body))}},
  close(){db.close()}
 }
}
