import {DatabaseSync} from 'node:sqlite';
import {prepareEvaluationPublication} from '../src/evaluation-publication.mjs';
import {gradeCorrection} from '../src/grade-correction.mjs';
import {academicRadar} from '../src/academic-radar.mjs';
import {parentAccess} from '../src/parent-access.mjs';
import {schoolNotification} from '../src/school-notification.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const deny=reason=>({status:'rejected',reason});
// Lab-only authoritative fixture storage. No client may seed or resolve teacher/parent identity.
export function openGradesP04Lab({filename,clock=Date.now,failBeforeNotice=false}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS evaluations(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS grades(school TEXT NOT NULL,evaluation TEXT NOT NULL,student TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,evaluation,student,version)); CREATE TABLE IF NOT EXISTS events(school TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS notices(school TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,ref))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const load=(school,ref)=>{const row=db.prepare('SELECT body FROM evaluations WHERE school=? AND id=?').get(school,ref);return row?JSON.parse(row.body):null};
 const current=(school,ev,child)=>{const row=db.prepare('SELECT body FROM grades WHERE school=? AND evaluation=? AND student=? ORDER BY version DESC LIMIT 1').get(school,ev,child);return row?JSON.parse(row.body):null};
 const seen=(school,ref)=>db.prepare('SELECT id FROM events WHERE school=? AND id=?').get(school,ref);
 const actorOK=(a,s)=>a?.verified===true&&a.role==='teacher'&&a.schoolId===s&&id(a.id);
 function notice(s,event,student,recipients){if(failBeforeNotice)throw Error('INJECTED_NOTICE_FAILURE');for(const x of recipients){const n=schoolNotification({event:{id:event,schoolId:s,studentId:student,status:'committed',type:'grade_published'},recipient:x?.recipient,grant:x?.grant,now:clock()});if(n.status==='ready_for_server_outbox')db.prepare('INSERT OR IGNORE INTO notices VALUES(?,?,?)').run(s,n.dedupeKey,JSON.stringify(n))}}
 return {
  seed({evaluation,assignment,expectedStudents,results,scope}){
   if(!evaluation||![evaluation.schoolId,evaluation.id].every(id)||!scope||!['schoolId','classId','subjectId','periodId'].every(k=>scope[k]===evaluation[k])||!['sectionId','levelId','ruleVersion'].every(k=>id(scope[k]))||!Number.isSafeInteger(evaluation.weight)||evaluation.weight<1)throw Error('FIXTURE');
   db.prepare('INSERT INTO evaluations VALUES(?,?,?)').run(evaluation.schoolId,evaluation.id,JSON.stringify({evaluation,assignment,expectedStudents,results,scope}));
  },
  publish({schoolId,evaluationId,actor,eventId,expectedVersion,recipients=[]}={}){
   if(![schoolId,evaluationId,eventId].every(id)||!actorOK(actor,schoolId)||!Array.isArray(recipients))return deny('SCOPE');
   return atomic(()=>{if(seen(schoolId,eventId))return deny('REPLAY');const ctx=load(schoolId,evaluationId);if(!ctx||ctx.evaluation.version!==expectedVersion)return deny('VERSION');const r=prepareEvaluationPublication({...ctx,actorId:actor.id});if(r.status!=='ready_for_server_publication')return r;
    for(const x of r.records){if(x.score!==null&&!Number.isSafeInteger(x.score))return deny('INTEGER_SCORE_UNITS_REQUIRED');const g={...ctx.scope,id:evaluationId+':'+x.studentId,studentId:x.studentId,evaluationId,teacherId:actor.id,maximum:ctx.evaluation.maximum,weight:ctx.evaluation.weight,score:x.score,status:'published',version:1,...(x.score===null?{exception:x.status,exceptionRuleId:x.exceptionRuleId}:{})};db.prepare('INSERT INTO grades VALUES(?,?,?,?,?)').run(schoolId,evaluationId,x.studentId,1,JSON.stringify(g));notice(schoolId,eventId+':'+x.studentId,x.studentId,recipients)}
    ctx.evaluation={...ctx.evaluation,status:'published',version:expectedVersion+1};db.prepare('UPDATE evaluations SET body=? WHERE school=? AND id=?').run(JSON.stringify(ctx),schoolId,evaluationId);db.prepare('INSERT INTO events VALUES(?,?)').run(schoolId,eventId);return {status:'committed',version:ctx.evaluation.version};
   });
  },
  correct({schoolId,evaluationId,studentId,request,actor,approval,recipients=[]}={}){
   if(![schoolId,evaluationId,studentId,request?.id].every(id)||!actorOK(actor,schoolId)||!Array.isArray(recipients)||!Number.isSafeInteger(request.newScore))return deny('SCOPE');
   return atomic(()=>{if(seen(schoolId,request.id))return deny('REPLAY');const published=current(schoolId,evaluationId,studentId);const r=gradeCorrection({published,request,actor,approval});if(r.status!=='ready_for_append_only_transaction')return r;
    const next={...published,score:r.newScore,version:published.version+1,previousScore:r.previousScore,reasonRef:r.reasonRef,approvalRef:r.approvalRef};db.prepare('INSERT INTO grades VALUES(?,?,?,?,?)').run(schoolId,evaluationId,studentId,next.version,JSON.stringify(next));notice(schoolId,request.id,studentId,recipients);db.prepare('INSERT INTO events VALUES(?,?)').run(schoolId,request.id);return {status:'committed',version:next.version};
   });
  },
  parentView({context,child,cohort,expectedEvaluationIds}={}){
   const now=clock();if(!child||cohort?.schoolId!==child.schoolId||!parentAccess(context,'grades',child,now)||!parentAccess(context,'academic_rank',child,now)||!Array.isArray(expectedEvaluationIds))return deny('PARENT_SCOPE');
   const rows=db.prepare('SELECT g.body FROM grades g WHERE g.school=? AND g.version=(SELECT MAX(v.version) FROM grades v WHERE v.school=g.school AND v.evaluation=g.evaluation AND v.student=g.student)').all(child.schoolId).map(x=>JSON.parse(x.body)).filter(x=>expectedEvaluationIds.includes(x.evaluationId)&&['schoolId','sectionId','levelId','classId','subjectId','periodId','ruleVersion'].every(k=>x[k]===cohort[k]));
   const rank=academicRadar({cohort,studentId:child.id,expectedEvaluationIds,rows,computedAt:now});return {status:'available',grades:rows.filter(x=>x.studentId===child.id).map(x=>({evaluationId:x.evaluationId,score:x.score,maximum:x.maximum,version:x.version})),rank};
  },
  inspect(school){return {grades:db.prepare('SELECT body FROM grades WHERE school=?').all(school).map(x=>JSON.parse(x.body)),notices:db.prepare('SELECT body FROM notices WHERE school=?').all(school).map(x=>JSON.parse(x.body))}},
  close(){db.close()}
 }
}
