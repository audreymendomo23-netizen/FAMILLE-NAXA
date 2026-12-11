import {createHash} from 'node:crypto';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const generic='Nouvelle information disponible dans CAMPUS237.';
const event='campus.books.notice',title='campus.books.notification.title',body='campus.books.notification.body';
const ref=k=>{const h=createHash('sha256').update('campus237/inbox/'+k).digest('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32)};
// Candidate transport to the existing family inbox, not a push/email provider.
// Pool must be a dedicated trusted service with only the necessary grants.
// The authorized source resolver independently checks current school/parent eligibility.
export function createBookFamilyInbox({pool,authorizeRecipient}={}){
 if(typeof pool?.connect!=='function'||typeof authorizeRecipient!=='function')throw Error('INBOX_CONFIGURATION');
 const valid=x=>id(x?.schoolId)&&id(x?.recipientRef)&&digest(x?.idempotencyKey);
 async function tx(work){const db=await pool.connect();let broken=false;try{await db.query('BEGIN');const out=await work(db);await db.query('COMMIT');return out}catch(e){try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}}
 async function eligible(db,x){
  const school=await authorizeRecipient(db,{schoolId:x.schoolId,recipientId:x.recipientRef});if(school?.verified!==true||school.schoolId!==x.schoolId||school.recipientId!==x.recipientRef||!id(school.organizationId))return null;
  const q=await db.query("SELECT a.id::text AS id FROM famille_core.applications a JOIN famille_core.memberships m ON m.app_id=a.id AND m.user_id=$1 AND m.organization_id=$2 AND m.status='active' JOIN famille_core.notification_preferences p ON p.app_id=a.id AND p.user_id=m.user_id AND p.channel='in_app' AND p.enabled WHERE a.code='campus237' AND a.status='active' FOR SHARE OF a,m,p",[x.recipientRef,school.organizationId]);
  return q.rows.length===1?q.rows[0].id:null;
 }
 const payload=x=>({source:'campus.books',idempotencyKey:x.idempotencyKey,schoolId:x.schoolId});
 const verify=async(db,x,appId)=>{const q=await db.query("SELECT 1 FROM famille_core.notifications WHERE id=$1 AND user_id=$2 AND app_id=$3 AND event_code=$4 AND title_key=$5 AND body_key=$6 AND payload=$7::jsonb",[ref(x.idempotencyKey),x.recipientRef,appId,event,title,body,JSON.stringify(payload(x))]);return q.rowCount===1};
 return {
  async transport(x){if(!valid(x)||x.message!==generic)return {status:'denied'};return tx(async db=>{
   const appId=await eligible(db,x);if(!appId)return {status:'denied'};
   await db.query("INSERT INTO famille_core.notifications(id,user_id,app_id,event_code,title_key,body_key,payload) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT(id) DO NOTHING",[ref(x.idempotencyKey),x.recipientRef,appId,event,title,body,JSON.stringify(payload(x))]);
   if(!await verify(db,x,appId))throw Error('INBOX_COLLISION');
   return {status:'delivered',channel:'in_app',receiptRef:ref(x.idempotencyKey),idempotencyKey:x.idempotencyKey,recipientRef:x.recipientRef,schoolId:x.schoolId};
  })},
  async verifyReceipt(x){if(!valid(x)||x.status!=='delivered'||x.channel!=='in_app'||x.receiptRef!==ref(x.idempotencyKey))return false;return tx(async db=>{const appId=await eligible(db,x);return !!appId&&await verify(db,x,appId)})}
 };
}
