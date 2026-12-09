import {DatabaseSync} from 'node:sqlite';
import {apeContribution} from '../src/ape-contribution.mjs';
import {apeMinutes} from '../src/ape-minutes.mjs';
import {meetingWorkflow} from '../src/meeting-workflow.mjs';
import {prepareSummons} from '../src/summons-workflow.mjs';
const deny=reason=>({status:'rejected',reason});
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
export function openAssociationP04Lab({filename,clock=Date.now,resolveMandate,resolveInvitation,resolveProvider,providerStatus}={}){
 if(typeof resolveMandate!=='function')throw Error('RESOLVER_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS records(school TEXT NOT NULL,id TEXT NOT NULL,kind TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id,kind)); CREATE TABLE IF NOT EXISTS contributions(school TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,ref)); CREATE TABLE IF NOT EXISTS minutes(school TEXT NOT NULL,meeting TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,meeting,version)); CREATE TABLE IF NOT EXISTS events(school TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS notices(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(s,i,k)=>{const r=db.prepare('SELECT body FROM records WHERE school=? AND id=? AND kind=?').get(s,i,k);return r?JSON.parse(r.body):null};
 const seen=(s,e)=>db.prepare('SELECT id FROM events WHERE school=? AND id=?').get(s,e);
 const log=(s,e)=>db.prepare('INSERT INTO events VALUES(?,?)').run(s,e);
 const notice=(s,e,recipient)=>db.prepare('INSERT INTO notices VALUES(?,?,?)').run(s,e,JSON.stringify({recipientId:recipient,lockScreenText:'Nouvelle information disponible dans CAMPUS237.',deliveryConfirmed:false}));
 return {
 seed(kind,row){if(!['meeting','summons'].includes(kind)||!id(row?.id)||!id(row.schoolId)||row.version!==0)throw Error('FIXTURE');db.prepare('INSERT INTO records VALUES(?,?,?,?)').run(row.schoolId,row.id,kind,JSON.stringify(row))},
 contribution({call,receipt,actor}={}){if(actor?.verified!==true||!id(call?.schoolId))return deny('SCOPE');return atomic(()=>{const r=apeContribution({call,receipt,actor,mandate:resolveMandate(call.schoolId,actor.id,call.apeId),priorRefs:db.prepare('SELECT ref FROM contributions WHERE school=?').all(call.schoolId).map(x=>x.ref)});if(r.status!=='ready_for_atomic_server_reconciliation')return r;db.prepare('INSERT INTO contributions VALUES(?,?,?)').run(call.schoolId,r.transactionRef,JSON.stringify(r));return {status:'committed',ledger:'association_only'}})},
 transition({schoolId,reference,kind,actor,event}={}){
  if(actor?.verified!==true||!id(schoolId)||!id(reference)||!id(event?.id)||!['meeting','summons'].includes(kind))return deny('SCOPE');return atomic(()=>{if(seen(schoolId,event.id))return deny('REPLAY');const row=read(schoolId,reference,kind);if(!row||row.version>=Number.MAX_SAFE_INTEGER)return deny('RECORD');const r=kind==='meeting'?meetingWorkflow({meeting:row,actor,event,mandate:resolveMandate(schoolId,actor.id,row.apeId),now:clock()}):prepareSummons({summons:row,actor,event,now:clock()});if(r.status!=='ready_for_server_transaction')return r;
   db.prepare('UPDATE records SET body=? WHERE school=? AND id=? AND kind=?').run(JSON.stringify({...row,state:r.to,version:row.version+1}),schoolId,reference,kind);log(schoolId,event.id);
   if(kind==='summons')notice(schoolId,event.id,row.parentId);
   // Meeting invitations are not delivered here: authorized provider dispatch is separate.
   return {status:'committed',state:r.to,version:row.version+1,recordingEnabled:false};
  });
 },
 approveMinutes({schoolId,meetingId,actor,minutes,approval}={}){
  if(actor?.verified!==true||approval?.verified!==true||approval.meetingId!==meetingId||approval.minutesId!==minutes?.id||approval.schoolId!==schoolId||approval.approverId===actor.id||!id(approval.approverId)||!id(approval.reference))return deny('APPROVAL');
  return atomic(()=>{const meeting=read(schoolId,meetingId,'meeting');if(!meeting)return deny('MEETING');const row=db.prepare('SELECT body FROM minutes WHERE school=? AND meeting=? ORDER BY version DESC LIMIT 1').get(schoolId,meetingId);const previous=row?JSON.parse(row.body):null;const r=apeMinutes({meeting,actor,minutes,previous,mandate:resolveMandate(schoolId,actor.id,meeting.apeId)});const approver=resolveMandate(schoolId,approval.approverId,meeting.apeId);if(r.status!=='ready_for_approval'||!approver||approver.active!==true||approver.role!=='ape_president'||approver.schoolId!==schoolId||approver.apeId!==meeting.apeId||approver.actorId!==approval.approverId)return deny(r.reason??'APPROVAL');db.prepare('INSERT INTO minutes VALUES(?,?,?,?)').run(schoolId,meetingId,r.version,JSON.stringify({...r,id:r.minutesId,status:'approved',approvalRef:approval.reference}));return {status:'committed',version:r.version};});
 },
 async verifyMeetingRoom({schoolId,meetingId,actor}={}){
  if(actor?.verified!==true||!id(schoolId)||!id(meetingId)||typeof resolveInvitation!=='function'||typeof resolveProvider!=='function'||typeof providerStatus!=='function')return deny('SCOPE_OR_PROVIDER');
  const meeting=read(schoolId,meetingId,'meeting');if(!meeting)return deny('MEETING');
  const invitation=resolveInvitation(schoolId,meetingId,actor.id),provider=resolveProvider(schoolId,meetingId);
  const r=await providerStatus({meeting,actor,invitation,provider});
  const current=read(schoolId,meetingId,'meeting'),fresh=resolveInvitation(schoolId,meetingId,actor.id);
  if(!current||current.version!==meeting.version||!fresh||fresh.status!=='accepted'||fresh.actorId!==actor.id||fresh.expiresAt<=clock()||r?.status!=='provider_room_verified'||r.meetingId!==meetingId||r.hostAdmissionRequired!==true||r.tokenIssued!==false||r.recordingAllowed!==false)return deny('ROOM_REVIEW');
  return {status:'provider_room_verified',hostAdmissionRequired:true,tokenIssued:false,recordingAllowed:false};
 },
 inspect(school){return {contributions:db.prepare('SELECT body FROM contributions WHERE school=?').all(school).map(x=>JSON.parse(x.body)),minutes:db.prepare('SELECT body FROM minutes WHERE school=? ORDER BY version').all(school).map(x=>JSON.parse(x.body)),notices:db.prepare('SELECT body FROM notices WHERE school=?').all(school).map(x=>JSON.parse(x.body))}},close(){db.close()}
 }
}
