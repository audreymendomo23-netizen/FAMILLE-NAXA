import {DatabaseSync} from 'node:sqlite';
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
// Synthetic delivery adapter; signed provider ACK is not proof that a human read a message.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(x);
const hex=x=>createHash('sha256').update(x).digest('hex');
const text='Nouvelle information disponible dans CAMPUS237.';
const reject=reason=>({status:'rejected',reason});
export function openNoticeDeliveryLab({filename,endpoint,secret,resolveGrant,fetchImpl=fetch,clock=Date.now}={}){
 const url=new URL(endpoint);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!Buffer.isBuffer(secret)||secret.length<32||typeof resolveGrant!=='function')throw Error('CONFIGURATION');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS deliveries(school TEXT NOT NULL,id TEXT NOT NULL,recipient TEXT NOT NULL,event TEXT NOT NULL,state TEXT NOT NULL,attempts INTEGER NOT NULL,lease INTEGER NOT NULL,receipt TEXT,PRIMARY KEY(school,id))');
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
 const get=(s,k)=>db.prepare('SELECT * FROM deliveries WHERE school=? AND id=?').get(s,k);
 const authorized=(s,r,e)=>{const g=resolveGrant(s,r,e);return g?.active===true&&g.schoolId===s&&g.recipientId===r&&g.eventId===e&&Number.isSafeInteger(g.expiresAt)&&g.expiresAt>clock()};
 return {
  // Only trusted outbox consumer calls this, never a browser.
  enqueue({schoolId,notice}={}){
   if(![schoolId,notice?.recipientId,notice?.eventId,notice?.dedupeKey].every(id)||notice.lockScreenText!==text||notice.containsSensitiveDetails!==false||notice.deliveryConfirmed!==false||!authorized(schoolId,notice.recipientId,notice.eventId))return reject('SCOPE');
   return tx(()=>{const prior=get(schoolId,notice.dedupeKey);if(prior)return prior.recipient===notice.recipientId&&prior.event===notice.eventId?{status:prior.state,replayed:true}:reject('COLLISION');
    db.prepare('INSERT INTO deliveries VALUES(?,?,?,?,?,?,?,?)').run(schoolId,notice.dedupeKey,notice.recipientId,notice.eventId,'pending',0,0,null);return {status:'pending'}});
  },
  async dispatch({schoolId,reference}={}){
   if(!id(schoolId)||!id(reference))return reject('SCOPE');
   const claim=tx(()=>{const row=get(schoolId,reference),now=clock();if(!row)return reject('UNKNOWN');if(row.state==='delivered')return {status:'delivered',replayed:true};if(row.state==='revoked'||!authorized(schoolId,row.recipient,row.event)){db.prepare("UPDATE deliveries SET state='revoked' WHERE school=? AND id=?").run(schoolId,reference);return reject('REVOKED')}
    if(row.state==='sending'&&row.lease>now)return {status:'pending'};if(row.attempts>=5)return {status:'review_required'};
    const attempt=row.attempts+1;db.prepare("UPDATE deliveries SET state='sending',attempts=?,lease=? WHERE school=? AND id=?").run(attempt,now+30000,schoolId,reference);return {status:'claimed',row,attempt}});
   if(claim.status!=='claimed')return claim;
   const {row,attempt}=claim,key=hex(JSON.stringify([schoolId,reference])),body=JSON.stringify({idempotencyKey:key,recipientRef:row.recipient,message:text}),sig=createHmac('sha256',secret).update(body).digest('hex');
   let receipt=null;
   try{const res=await fetchImpl(url.href,{method:'POST',redirect:'error',cache:'no-store',headers:{'content-type':'application/json','x-lab-signature':sig,'idempotency-key':key},body,signal:AbortSignal.timeout(5000)});
    if(res.ok&&!res.redirected&&res.body){const reader=res.body.getReader(),parts=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw Error('LIMIT')}parts.push(value)}}finally{reader.releaseLock()}
     const raw=Buffer.concat(parts),signature=res.headers.get('x-lab-signature')??'';if(/^[a-f0-9]{64}$/.test(signature)&&timingSafeEqual(createHmac('sha256',secret).update(raw).digest(),Buffer.from(signature,'hex'))){const r=JSON.parse(raw);if(r.idempotencyKey===key&&r.status==='delivered'&&id(r.receiptRef))receipt=r.receiptRef}
    }
   }catch{}
   return tx(()=>{const current=get(schoolId,reference);if(!current||current.attempts!==attempt||current.state!=='sending')return {status:'review_required'};
    if(!authorized(schoolId,row.recipient,row.event)){db.prepare("UPDATE deliveries SET state='revoked',lease=0 WHERE school=? AND id=?").run(schoolId,reference);return reject('REVOKED')}
    const state=receipt?'delivered':attempt>=5?'review_required':'pending';db.prepare('UPDATE deliveries SET state=?,receipt=?,lease=0 WHERE school=? AND id=?').run(state,receipt,schoolId,reference);return {status:state,deliveryConfirmed:state==='delivered',humanReadConfirmed:false}
   });
  },
  close(){db.close()}
 }
}
