import {DatabaseSync} from 'node:sqlite';
import {createHash,verify} from 'node:crypto';
import {gateEvent} from '../src/gate-event.mjs';
import {transportScan} from '../src/transport-scan.mjs';
import {schoolNotification} from '../src/school-notification.mjs';
import {busParentTracking} from '../src/bus-parent-tracking.mjs';
const deny=reason=>({status:'rejected',reason});
const hash=x=>createHash('sha256').update(x).digest('hex');
export function badgeSigningBytes(b){return Buffer.from(JSON.stringify([b.id,b.schoolId,b.studentId,b.expiresAt]))}
export function openGateTransportP04Lab({filename,resolveBadge,resolveRecipients,resolvePickup=()=>false,clock=Date.now,failBeforeNotice=false}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS scans(school TEXT NOT NULL,id TEXT NOT NULL,student TEXT NOT NULL,channel TEXT NOT NULL,trip TEXT NOT NULL,at INTEGER NOT NULL,digest TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS notices(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const latest=(school,student,channel,trip)=>{const r=db.prepare('SELECT body FROM scans WHERE school=? AND student=? AND channel=? AND trip=? ORDER BY at DESC LIMIT 1').get(school,student,channel,trip);return r?JSON.parse(r.body):null};
 return {
  scan({actor,event,token,trip,assignment}={}){
   if(actor?.verified!==true||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||!event||!Number.isSafeInteger(event.at)||event.at>clock())return deny('SCOPE');
   return atomic(()=>{const b=resolveBadge(hash(token));if(!b||b.badge?.status!=='active'||b.badge.expiresAt<=clock()||b.badge.schoolId!==actor.schoolId)return deny('BADGE');
    let valid=false;try{valid=verify(null,badgeSigningBytes(b.badge),b.publicKey,b.signature)}catch{}if(!valid)return deny('SIGNATURE');
    const badge={...b.badge,signatureVerified:true},school=badge.schoolId,student=badge.studentId,channel=trip?'bus':'gate',tripId=trip?.id??'',digest=hash(JSON.stringify([actor.id,actor.deviceId,event,channel,tripId,student]));
    // Revalidate current role, device and bus assignment before any idempotent acknowledgement.
    if(typeof actor.id!=='string'||!actor.id||typeof actor.deviceId!=='string'||!actor.deviceId||event.deviceId!==actor.deviceId||(!trip&&actor.role!=='gate_agent')||(trip&&(actor.role!=='bus_attendant'||trip.status!=='active'||trip.schoolId!==school||actor.tripId!==trip.id||assignment?.active!==true||assignment.tripId!==trip.id||assignment.schoolId!==school||assignment.studentId!==student||event.studentId!==student||!Array.isArray(assignment.stopIds)||!assignment.stopIds.includes(event.stopId))))return deny('ACTOR_SCOPE');
    const prior=db.prepare('SELECT digest FROM scans WHERE school=? AND id=?').get(school,event.id);if(prior)return prior.digest===digest?{status:'committed',replayed:true}:{status:'rejected',reason:'COLLISION'};
    const priorScan=latest(school,student,channel,tripId),previous=priorScan?{...priorScan,at:priorScan.occurredAt}:null;
    if(!trip&&event.direction==='exit'&&typeof b.pickupRequired!=='boolean')return deny('PICKUP_POLICY_REQUIRED');
    const result=trip?transportScan({trip,assignment,actor,event:{...event,badgeVerified:true},previous,seenIds:[]}):gateEvent({badge,actor,event:{...event,pickupRequired:b.pickupRequired===true,pickupVerified:b.pickupRequired===true&&event.direction==='exit'?resolvePickup(badge,actor,event)===true:false},previous,seenEventIds:[]});
    if(trip&&assignment?.studentId!==student)return deny('BADGE_STUDENT');
    if(!['ready_for_server_transaction','offline_pending'].includes(result.status))return result;
    const saved={...result,status:'committed',delayed:event.online===false};db.prepare('INSERT INTO scans VALUES(?,?,?,?,?,?,?,?)').run(school,event.id,student,channel,tripId,event.at,digest,JSON.stringify(saved));
    if(failBeforeNotice)throw Error('INJECTED_NOTICE_FAILURE');
    for(const {recipient,grant} of resolveRecipients(school,student)??[]){const n=schoolNotification({event:{id:event.id,schoolId:school,studentId:student,status:'committed',type:'gate_changed'},recipient,grant,now:clock()});if(n.status==='ready_for_server_outbox')db.prepare('INSERT OR IGNORE INTO notices VALUES(?,?,?)').run(school,n.dedupeKey,JSON.stringify({...n,delayed:saved.delayed,channel}));}
    return {status:'committed',replayed:false,delayed:saved.delayed};
   });
  },
  track(input){const {child,trip}=input;const boarding=child&&trip?latest(child.schoolId,child.id,'bus',trip.id):null;return busParentTracking({...input,boarding})},
  inspect(school){return {scans:db.prepare('SELECT body FROM scans WHERE school=? ORDER BY at,id').all(school).map(r=>JSON.parse(r.body)),notices:db.prepare('SELECT body FROM notices WHERE school=?').all(school).map(r=>JSON.parse(r.body))}},close(){db.close()}
 }
}
