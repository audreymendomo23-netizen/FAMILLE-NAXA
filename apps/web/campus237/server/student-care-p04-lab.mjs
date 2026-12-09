import {DatabaseSync} from 'node:sqlite';
import {infirmaryAccess} from '../src/infirmary-access.mjs';
import {disciplineDecision} from '../src/discipline-decision.mjs';
import {disciplineFollowup} from '../src/discipline-followup.mjs';
const deny=reason=>({status:'rejected',reason});
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
// References only: no clinical data, medication advice or automated sanction.
export function openStudentCareP04Lab({filename,resolveGrant,clock=Date.now}={}){
 if(typeof resolveGrant!=='function')throw Error('GRANT_RESOLVER_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS records(school TEXT NOT NULL,id TEXT NOT NULL,kind TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id,kind)); CREATE TABLE IF NOT EXISTS history(school TEXT NOT NULL,id TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS accesses(school TEXT NOT NULL,ref TEXT NOT NULL,actor TEXT NOT NULL,purpose TEXT NOT NULL,at INTEGER NOT NULL)');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(['committed','available'].includes(r.status)?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(s,i,k)=>{const r=db.prepare('SELECT body FROM records WHERE school=? AND id=? AND kind=?').get(s,i,k);return r?JSON.parse(r.body):null};
 const allowed=(s,a)=>id(s)&&a?.verified===true&&id(a.id)&&a.schoolId===s;
 const log=(s,i,r,b)=>db.prepare('INSERT INTO history VALUES(?,?,?,?)').run(s,i,r,JSON.stringify(b));
 const seen=(s,i)=>db.prepare('SELECT id FROM history WHERE school=? AND id=?').get(s,i);
 return {
 seedInfirmary(record){if(![record?.schoolId,record?.id,record?.studentId,record?.clinicalRef,record?.instructionRef].every(id))throw Error('FIXTURE');const {schoolId,id:ref,studentId,clinicalRef,instructionRef}=record;db.prepare('INSERT INTO records VALUES(?,?,?,?)').run(schoolId,ref,'infirmary',JSON.stringify({schoolId,id:ref,studentId,clinicalRef,instructionRef}))},
 seedIncident(record){if(![record?.schoolId,record?.id,record?.studentId].every(id)||record.status!=='reviewed'||record.version!==0)throw Error('FIXTURE');db.prepare('INSERT INTO records VALUES(?,?,?,?)').run(record.schoolId,record.id,'incident',JSON.stringify(record))},
 accessInfirmary({schoolId,reference,actor,purpose}={}){
  if(!allowed(schoolId,actor)||!id(reference))return deny('SCOPE');
  return atomic(()=>{const record=read(schoolId,reference,'infirmary'),now=clock(),r=infirmaryAccess({record,actor,purpose,grant:resolveGrant(schoolId,reference,actor.id,purpose),now});if(!['eligible_for_protected_server_access','eligible_for_minimized_server_access'].includes(r.status))return r;
   db.prepare('INSERT INTO accesses VALUES(?,?,?,?,?)').run(schoolId,reference,actor.id,purpose,now);
   return {status:'available',reference:r.reference,clinicalDetails:r.status==='eligible_for_protected_server_access'};
  });
 },
 decide({schoolId,incidentId,actor,decision,policy}={}){
  if(!allowed(schoolId,actor)||!id(incidentId)||!id(decision?.id))return deny('SCOPE');
  return atomic(()=>{if(seen(schoolId,decision.id))return deny('REPLAY');const incident=read(schoolId,incidentId,'incident');const r=disciplineDecision({incident,actor,decision,policy});if(r.status!=='ready_for_server_transaction')return r;
   const next={id:decision.id,schoolId,studentId:r.studentId,authorId:actor.id,state:'approved',version:0,measure:r.measure,reasonRef:r.reasonRef,incidentId,policyVersion:r.policyVersion};
   db.prepare('INSERT INTO records VALUES(?,?,?,?)').run(schoolId,next.id,'decision',JSON.stringify(next));db.prepare('UPDATE records SET body=? WHERE school=? AND id=? AND kind=?').run(JSON.stringify({...incident,status:'decided',version:incident.version+1}),schoolId,incidentId,'incident');log(schoolId,decision.id,next.id,{action:'decide',...next});return {status:'committed',state:'approved'};
  });
 },
 markNotified({schoolId,decisionId,actor,event}={}){
  if(!allowed(schoolId,actor)||actor.role!=='director'||actor.delegationVerified!==true||!id(event?.id)||event.deliveryVerified!==true||!id(event.evidenceRef))return deny('SCOPE_OR_DELIVERY');
  return atomic(()=>{const d=read(schoolId,decisionId,'decision');if(!d||d.state!=='approved'||d.version!==event.expectedVersion||seen(schoolId,event.id))return deny('VERSION_OR_REPLAY');const n={...d,state:'notified',version:d.version+1};db.prepare('UPDATE records SET body=? WHERE school=? AND id=? AND kind=?').run(JSON.stringify(n),schoolId,d.id,'decision');log(schoolId,event.id,d.id,{action:'notified',evidenceRef:event.evidenceRef,actorId:actor.id});return {status:'committed',state:n.state}});
 },
 followup({schoolId,decisionId,actor,request,policy}={}){
  if(!allowed(schoolId,actor)||!id(request?.id))return deny('SCOPE');return atomic(()=>{if(seen(schoolId,request.id))return deny('REPLAY');const d=read(schoolId,decisionId,'decision');const r=disciplineFollowup({decision:d,actor,request,policy});if(r.status!=='ready_for_server_transaction')return r;
   const next={...d,state:r.to,version:d.version+1};db.prepare('UPDATE records SET body=? WHERE school=? AND id=? AND kind=?').run(JSON.stringify(next),schoolId,d.id,'decision');log(schoolId,request.id,d.id,{action:request.action,from:d.state,to:r.to,reasonRef:request.reasonRef,actorId:actor.id});return {status:'committed',state:r.to};
  });
 },inspect(school){return {accesses:db.prepare('SELECT ref,actor,purpose,at FROM accesses WHERE school=?').all(school),history:db.prepare('SELECT body FROM history WHERE school=? ORDER BY rowid').all(school).map(x=>JSON.parse(x.body))}},close(){db.close()}
 }
}
