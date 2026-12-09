// Browser qualification; use a local test origin served by the existing browser harness.
const assert=require('node:assert/strict');
async function qualify(page,origin,appId){
 if(!['naxa-hotel','campus237'].includes(appId))throw Error('APP_REQUIRED');
 await page.goto(origin);
 return page.evaluate(async appId=>{
 const {openOfflineQueue}=await import('/packages/core-web/src/operations/duo-offline-queue.mjs');
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');let now=100;
 const action=appId==='naxa-hotel'?'room.transition':'teacher.transition';
 const base={appId,organizationId:id(1),siteId:id(2)},s={...base,userId:id(3),deviceId:id(4),status:'active',deviceActive:true,siteIds:[base.siteId],permissions:[action],expiresAt:200},c={...base,commandId:id(5),aggregateId:id(6),expectedVersion:1,action};
 const name='duo-test-'+crypto.randomUUID(),open=()=>openOfflineQueue({indexedDB,appId:base.appId,name,clock:()=>now});
 let q=await open();const passed=[];const check=(label,ok)=>{if(!ok)throw Error(label);passed.push(label)};const ack=(cmd=c,ss=s)=>({status:'committed',command:cmd,actorId:ss.userId,deviceId:ss.deviceId,version:2});
 await q.enqueue(s,c);q.close();q=await open();check('durable reopen',(await q.list(s,base.siteId)).length===1);await q.enqueue(s,c);check('idempotent enqueue',(await q.list(s,base.siteId)).length===1);check('other user isolated',(await q.list({...s,userId:id(9)},base.siteId)).length===0);check('other device isolated',(await q.list({...s,deviceId:id(9)},base.siteId)).length===0);let denied=false;try{await q.enqueue(s,{...c,aggregateId:id(10)})}catch{denied=true}check('collision rejected',denied);check('wrong scope ack retained',(await q.sync(s,c,async()=>ack({...c,siteId:id(9)}))).status==='retry');check('wrong device ack retained',(await q.sync(s,c,async()=>ack(c,{...s,deviceId:id(9)}))).status==='retry');check('network error retained',(await q.sync(s,c,async()=>{throw Error('offline')})).status==='retry');check('session expiry during send retained',(await q.sync(s,c,async()=>{now=200;return ack()})).status==='retained');now=100;check('valid ack removes',(await q.sync(s,c,async()=>ack())).removed===true&&(await q.list(s,base.siteId)).length===0);const d={...c,commandId:id(7)};await q.enqueue(s,d);check('conflict retained',(await q.sync(s,d,async()=>({...ack(d),status:'conflict'}))).status==='conflict');check('conflict not retried automatically',(await q.sync(s,d,async()=>{throw Error('must not send')})).status==='conflict');q.close();return passed;
 },appId);
}
module.exports={qualify};
