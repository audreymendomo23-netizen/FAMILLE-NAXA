import {DatabaseSync} from 'node:sqlite';
import {enrolmentTransition} from '../src/enrolment-transition.mjs';
import {enrolmentException} from '../src/enrolment-exception.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const reject=reason=>({status:'rejected',reason});
// Synthetic isolated lab. Identity/official references must be verified by a trusted resolver.
export function openEnrolmentP04Lab({filename,clock=Date.now,resolveIdentity,resolveProof}={}){
 if(typeof resolveIdentity!=='function'||typeof resolveProof!=='function')throw Error('TRUSTED_RESOLVERS_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS enrolments(school TEXT NOT NULL,id TEXT NOT NULL,student TEXT NOT NULL,year TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id),UNIQUE(school,student,year)); CREATE TABLE IF NOT EXISTS enrolment_events(school TEXT NOT NULL,id TEXT NOT NULL,record TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS settlement_claims(school TEXT NOT NULL,ref TEXT NOT NULL,record TEXT NOT NULL,PRIMARY KEY(school,ref))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'||r.status==='existing'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const load=(school,ref)=>{const row=db.prepare('SELECT body FROM enrolments WHERE school=? AND id=?').get(school,ref);return row?JSON.parse(row.body):null};
 const scope=(a,s)=>id(s)&&id(a?.id)&&a.verified===true&&a.schoolId===s;
 return {
  open({schoolId,yearId,recordId,identityRef,actor}={}){
   if(![schoolId,yearId,recordId,identityRef].every(id)||!scope(actor,schoolId)||actor.role!=='admissions')return reject('SCOPE');
   const person=resolveIdentity({schoolId,identityRef});
   if(!person||person.verified!==true||person.conflict!==false||person.schoolId!==schoolId||!id(person.studentId)||person.officialMatricule!=null&&(!id(person.officialMatricule)||person.officialVerified!==true)||typeof person.transferRequired!=='boolean')return reject('IDENTITY_REVIEW');
   return atomic(()=>{const prior=db.prepare('SELECT body FROM enrolments WHERE school=? AND student=? AND year=?').get(schoolId,person.studentId,yearId);if(prior){const r=JSON.parse(prior.body);return {status:'existing',recordId:r.id,version:r.version}}
    if(load(schoolId,recordId))return reject('REFERENCE_COLLISION');
    const r={id:recordId,schoolId,studentId:person.studentId,yearId,version:0,state:'ENR-00',officialMatricule:person.officialMatricule??null,transferRequired:person.transferRequired,officialResolved:false};db.prepare('INSERT INTO enrolments VALUES(?,?,?,?,?)').run(schoolId,recordId,r.studentId,yearId,JSON.stringify(r));return {status:'committed',recordId,version:0};
   });
  },
  transition({schoolId,recordId,actor,event}={}){
   if(!scope(actor,schoolId)||!id(recordId)||!id(event?.id)||!id(event.action)||!id(event.proofRef))return reject('SCOPE');
   return atomic(()=>{if(db.prepare('SELECT id FROM enrolment_events WHERE school=? AND id=?').get(schoolId,event.id))return reject('REPLAY');
    const r=load(schoolId,recordId);if(!r||r.version!==event.expectedVersion||r.version>=Number.MAX_SAFE_INTEGER)return reject('VERSION');
    const proof=resolveProof({schoolId,recordId,proofRef:event.proofRef,action:event.action});
    if(!proof||proof.verified!==true||proof.reference!==event.proofRef)return reject('PROOF_REQUIRED');
    if(event.action==='resolve_identity'&&r.transferRequired)return reject('OFFICIAL_TRANSFER_REQUIRED');
    if(event.action==='resolve_official'&&r.transferRequired&&(proof.officialRequired!==true||proof.officialTransferVerified!==true))return reject('OFFICIAL_TRANSFER_REQUIRED');
    if(['admit','declare_payment','review_payment','confirm_payment','confirm_enrolment','waive_and_enrol','activate_card'].includes(event.action)&&r.transferRequired&&!r.officialResolved)return reject('OFFICIAL_TRANSFER_REQUIRED');
    if(event.action==='confirm_enrolment'&&r.settlementId!==proof.settlementId)return reject('SETTLEMENT_MISMATCH');
    const input={record:r,actor,proof};let decision=enrolmentTransition({...input,action:event.action,expectedVersion:event.expectedVersion,at:clock()});
    if(decision.reason==='INVALID_ACTION')decision=enrolmentException({...input,event});
    if(decision.status!=='ready_for_server_transaction')return decision;
    if(event.action==='confirm_payment'){
     if(db.prepare('SELECT ref FROM settlement_claims WHERE school=? AND ref=?').get(schoolId,proof.settlementId))return reject('SETTLEMENT_ALREADY_USED');
     db.prepare('INSERT INTO settlement_claims VALUES(?,?,?)').run(schoolId,proof.settlementId,recordId);
    }
    const next={...r,state:decision.to,version:r.version+1,...(event.action==='resolve_official'?{officialResolved:true}:{}),...(event.action==='confirm_payment'?{settlementId:proof.settlementId}:{}),...(event.action==='admit'?{feeStatementId:proof.feeStatementId,classId:proof.classId}:{})};
    if(['ENR-03','ENR-04','ENR-12','ENR-13'].includes(next.state)&&r.transferRequired)next.officialResolved=false;
    db.prepare('UPDATE enrolments SET body=? WHERE school=? AND id=?').run(JSON.stringify(next),schoolId,recordId);db.prepare('INSERT INTO enrolment_events VALUES(?,?,?,?)').run(schoolId,event.id,recordId,JSON.stringify(decision));return {status:'committed',state:next.state,version:next.version};
   });
  },
  // Financial review queue is a read-only projection of committed ENR-07/08 records.
  // The authenticated host supplies the actor. No raw proof or receipt is disclosed.
  paymentReviewQueue({schoolId,actor,limit=50,after=null}={}){
   if(!scope(actor,schoolId)||actor.role!=='finance'||!Number.isSafeInteger(limit)||limit<1||limit>100||after!==null&&!id(after))return reject('SCOPE_OR_PAGE');
   const rows=db.prepare("SELECT id,body FROM enrolments WHERE school=? AND id>? AND json_extract(body,'$.state') IN ('ENR-07','ENR-08') ORDER BY id LIMIT ?").all(schoolId,after??'',limit+1);
   return {status:'available',rows:rows.slice(0,limit).map(x=>{const r=JSON.parse(x.body);return {recordId:r.id,yearId:r.yearId,feeStatementId:r.feeStatementId,version:r.version,state:r.state,settlementConfirmed:false}}),nextCursor:rows.length>limit?rows[limit-1].id:null};
  },
  inspect(school){return {records:db.prepare('SELECT body FROM enrolments WHERE school=?').all(school).map(x=>JSON.parse(x.body)),events:db.prepare('SELECT body FROM enrolment_events WHERE school=?').all(school).map(x=>JSON.parse(x.body))}},
  close(){db.close()}
 }
}
