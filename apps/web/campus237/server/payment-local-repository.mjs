import {DatabaseSync} from 'node:sqlite';
import {prepareCommittedSchoolNotices} from './payment-notices.mjs';
// Qualification only. Synthetic context and source evidence must be supplied by the harness.
export function openSchoolPaymentLab(path,{authorize,clock=Date.now,failAfterFeeWrite=false}={}){
 if(typeof authorize!=='function')throw Error('AUTHORITATIVE_AUTH_REQUIRED');
 const db=new DatabaseSync(path);let busy=false;
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=0;
 CREATE TABLE IF NOT EXISTS fee(k TEXT PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS context(k TEXT PRIMARY KEY,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS provider_ref(k TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS payment_commit(k TEXT PRIMARY KEY,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS receipt(k TEXT PRIMARY KEY REFERENCES payment_commit(k),body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS notice(k TEXT PRIMARY KEY,commit_key TEXT NOT NULL REFERENCES payment_commit(k),body TEXT NOT NULL);`);
 const key=(school,ref)=>JSON.stringify([school,ref]),get=(t,k)=>{const row=db.prepare('SELECT body FROM '+t+' WHERE k=?').get(k);return row?JSON.parse(row.body):null};
 const insert=(t,k,x)=>db.prepare('INSERT INTO '+t+'(k,body) VALUES(?,?)').run(k,JSON.stringify(x));
 const guard=()=>{if(busy)throw Error('TRANSACTION_IN_PROGRESS')};
 const same=(a,b)=>['id','schoolId','studentId','yearId','claimId','expectedVersion'].every(k=>a[k]===b[k]);
 return {seedFee(f){guard();db.prepare('INSERT INTO fee(k,version,body) VALUES(?,?,?)').run(key(f.schoolId,f.id),f.version,JSON.stringify(f))},seedContext(c,x){guard();insert('context',key(c.schoolId,c.id),x)},readFee(s,id){guard();return get('fee',key(s,id))},readReceipt(c){guard();return get('receipt',key(c.schoolId,c.id))},readNotices(c){guard();return db.prepare('SELECT body FROM notice WHERE commit_key=?').all(key(c.schoolId,c.id)).map(x=>JSON.parse(x.body))},close(){guard();db.close()},
 async transaction(run){guard();busy=true;let started=false,active=false,bound=null,actor=null,ctx=null;
 const check=c=>{if(!active||!bound||!same(c,bound))throw Error('TRANSACTION_SCOPE')};
 try{db.exec('BEGIN IMMEDIATE');started=true;active=true;
 const tx={async lockAuthorizedPaymentContext(c){if(!active||bound)throw Error('TRANSACTION_SCOPE');const a=await authorize(c);if(!a||a.authorized!==true||a.actor?.schoolId!==c.schoolId||!['accountant','finance_manager'].includes(a.actor.role))return null;bound={...c};actor=a.actor;ctx=get('context',key(c.schoolId,c.id));if(!ctx?.claim)return null;const claim=ctx.claim;return {...ctx,actor,authorized:true,fee:get('fee',key(c.schoolId,claim.feeId)),priorRefs:db.prepare('SELECT k FROM provider_ref WHERE k=?').get(key(c.schoolId,claim.transactionRef))?[claim.transactionRef]:[]}},
 async findPaymentCommit(c){check(c);return get('payment_commit',key(c.schoolId,c.id))},
 async commitPaymentAndReceipt({command:c,actor:a,audit,allocation,fee}){check(c);if(a.id!==actor.id||a.deviceId!==actor.deviceId||fee.schoolId!==c.schoolId||fee.studentId!==c.studentId||fee.yearId!==c.yearId||fee.version!==c.expectedVersion+1||audit.claimId!==c.claimId||audit.schoolId!==c.schoolId||audit.transactionRef!==ctx.claim.transactionRef||allocation.id!==fee.id||allocation.amount!==audit.amountXaf)throw Error('PAYMENT_SCOPE');
 const before=get('fee',key(c.schoolId,fee.id));if(!before||before.outstanding-fee.outstanding!==audit.amountXaf)throw Error('FEE_DELTA');
 const ck=key(c.schoolId,c.id),ref='lab-receipt:'+c.id;
 db.prepare('INSERT INTO provider_ref(k) VALUES(?)').run(key(c.schoolId,audit.transactionRef));
 const u=db.prepare('UPDATE fee SET version=?,body=? WHERE k=? AND version=?').run(fee.version,JSON.stringify(fee),key(c.schoolId,fee.id),c.expectedVersion);if(u.changes!==1)throw Error('STALE_FEE');
 if(failAfterFeeWrite)throw Error('SYNTHETIC_ROLLBACK');
 insert('payment_commit',ck,{command:c,actorId:a.id,deviceId:a.deviceId,receiptRef:ref,audit});
 insert('receipt',ck,{receiptRef:ref,schoolId:c.schoolId,studentId:c.studentId,feeId:fee.id,amountXaf:audit.amountXaf,dueBefore:before.outstanding,dueAfter:fee.outstanding,documentType:'synthetic_qualification_receipt'});
 const notices=prepareCommittedSchoolNotices({payment:{id:c.id,schoolId:c.schoolId,studentId:c.studentId,receiptRef:ref,status:'committed'},recipients:ctx.recipients??[],now:clock()});if(notices.status!=='ready_for_atomic_outbox')throw Error('NOTICE_REVIEW');
 for(const n of notices.entries)db.prepare('INSERT INTO notice(k,commit_key,body) VALUES(?,?,?)').run(JSON.stringify([c.schoolId,n.eventId,n.recipientId]),ck,JSON.stringify(n));
 return {receiptRef:ref,feeVersion:fee.version};}};
 const result=await run(tx);active=false;db.exec('COMMIT');started=false;return result;
 }catch(e){active=false;if(started)db.exec('ROLLBACK');throw e}finally{busy=false}}
 };
}
