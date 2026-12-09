import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const reject=reason=>({status:'rejected',reason});
// Opaque high-entropy one-time token, never a short PIN. Grant/actor resolved by trusted server.
export function openPickupP04Lab({filename,clock=Date.now}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS pickup(school TEXT NOT NULL,student TEXT NOT NULL,parent TEXT NOT NULL,id TEXT NOT NULL,digest TEXT UNIQUE NOT NULL,state TEXT NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS pickup_audit(school TEXT NOT NULL,id TEXT NOT NULL,action TEXT NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL)');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const validActor=(actor,school,role)=>id(actor?.id)&&actor.verified===true&&actor.schoolId===school&&actor.role===role;
 return {
  issue({schoolId,studentId,reference,actor,grant,expiresAt}={}){
   const now=clock();if(![schoolId,studentId,reference].every(id)||!validActor(actor,schoolId,'parent')||!grant||grant.parentId!==actor.id||grant.schoolId!==schoolId||grant.studentId!==studentId||grant.active!==true||grant.pickupAuthorized!==true||!Number.isSafeInteger(grant.expiresAt)||!Number.isSafeInteger(expiresAt)||expiresAt<=now||expiresAt>grant.expiresAt)return reject('GRANT');
   return atomic(()=>{if(db.prepare('SELECT id FROM pickup WHERE school=? AND id=?').get(schoolId,reference))return reject('REPLAY');const token=randomBytes(32).toString('base64url');db.prepare('INSERT INTO pickup VALUES(?,?,?,?,?,?,?)').run(schoolId,studentId,actor.id,reference,hash(token),'active',expiresAt);db.prepare('INSERT INTO pickup_audit VALUES(?,?,?,?,?)').run(schoolId,reference,'issue',actor.id,now);return {status:'issued',reference,token}});
  },
  consume({schoolId,studentId,token,actor,visualVerified,currentGrant}={}){
   if(![schoolId,studentId].every(id)||!validActor(actor,schoolId,'gate_agent')||visualVerified!==true||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return reject('SCOPE');
   return atomic(()=>{const now=clock(),row=db.prepare("SELECT id,parent FROM pickup WHERE school=? AND student=? AND digest=? AND state='active' AND expires>?").get(schoolId,studentId,hash(token),now);if(!row)return reject('INVALID_OR_USED');if(!currentGrant||currentGrant.parentId!==row.parent||currentGrant.schoolId!==schoolId||currentGrant.studentId!==studentId||currentGrant.active!==true||currentGrant.pickupAuthorized!==true||!Number.isSafeInteger(currentGrant.expiresAt)||currentGrant.expiresAt<=now)return reject('GRANT_REVOKED');const c=db.prepare("UPDATE pickup SET state='used' WHERE school=? AND id=? AND state='active'").run(schoolId,row.id);if(c.changes!==1)return reject('INVALID_OR_USED');db.prepare('INSERT INTO pickup_audit VALUES(?,?,?,?,?)').run(schoolId,row.id,'consume',actor.id,now);return {status:'committed',reference:row.id,pickupVerified:true}});
  },
  revoke({schoolId,reference,actor}={}){
   if(![schoolId,reference].every(id)||!validActor(actor,schoolId,'director'))return reject('SCOPE');
   return atomic(()=>{const c=db.prepare("UPDATE pickup SET state='revoked' WHERE school=? AND id=? AND state='active'").run(schoolId,reference);if(c.changes!==1)return reject('INVALID_OR_USED');db.prepare('INSERT INTO pickup_audit VALUES(?,?,?,?,?)').run(schoolId,reference,'revoke',actor.id,clock());return {status:'committed'}});
  },
  close(){db.close()}
 }
}
