import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openPartnerLab} from '../../src/operations/duo-partner-sqlite-lab.mjs';
import {receiveHotelPartner} from '../../../../apps/web/naxa-hotel/server/partner-p03.mjs';
import {receiveSignedSecurity} from '../../src/operations/duo-security-signed-intake.mjs';
import {createWideMeetStatus} from '../../../../apps/web/campus237/server/widemeet-p03.mjs';
const now=1000,secret=Buffer.alloc(32,7),scope={sourceApp:'zipple',targetApp:'naxa-hotel',organizationId:'org',siteId:'site'};
const event={...scope,id:'event-1',occurredAt:990,payload:{orderRef:'order-1',stayId:'stay-1'}};
const key={...scope,status:'active',secret,expiresAt:2000,maxAgeMs:100,grantId:'grant'};
const context={grant:{...scope,id:'grant',status:'active',expiresAt:2000},stay:{id:'stay-1',organizationId:'org',siteId:'site',roomId:'room',status:'open'},order:{sourceApp:'zipple',status:'confirmed',paymentStatus:'unpaid',currency:'XAF',amount:2000,orderRef:'order-1',servicePointId:'point',organizationId:'org',hotelSiteId:'site'},authorization:{allowed:true,authorizationId:'auth',staffId:'staff',stayId:'stay-1',roomId:'room',organizationId:'org',siteId:'site',orderRef:'order-1',servicePointId:'point',amount:2000},existingOrderRefs:[]};
const signed=e=>{const raw=Buffer.from(JSON.stringify(e));return {raw,signature:'v1='+createHmac('sha256',secret).update(raw).digest('hex'),keyId:'key'}};
const setup=async(t,run)=>{const dir=mkdtempSync(join(tmpdir(),'p03-')),path=join(dir,'db.sqlite');try{await run(path)}finally{rmSync(dir,{recursive:true,force:true})}};
const opts=(e,repository,k=key)=>({...signed(e),repository,resolveKey:async()=>k,now});
test('ZIPPLE journal persists, exact replay does not duplicate',async t=>setup(t,async path=>{
 let repo=openPartnerLab({path,loadContext:async()=>context});assert.equal((await receiveHotelPartner(opts(event,repo))).status,'recorded');repo.close();
 repo=openPartnerLab({path,loadContext:async()=>context});try{assert.equal((await receiveHotelPartner(opts(event,repo))).replayed,true);assert.equal(repo.count().partners,1)}finally{repo.close()}
}));
test('ZIPPLE changed bytes on same event and invalid signature denied',async t=>setup(t,async path=>{
 const repo=openPartnerLab({path,loadContext:async()=>context});try{await receiveHotelPartner(opts(event,repo));assert.equal((await receiveHotelPartner(opts({...event,occurredAt:991},repo))).reason,'REFERENCE_COLLISION');assert.equal((await receiveHotelPartner({...opts(event,repo),signature:'v1='+'0'.repeat(64)})).reason,'SIGNATURE');assert.equal(repo.count().partners,1)}finally{repo.close()}
}));
test('ZIPPLE cross site, expired grant, already paid and duplicate business ref cannot stage',async t=>setup(t,async path=>{
 let ctx=context;const repo=openPartnerLab({path,loadContext:async()=>ctx});try{assert.equal((await receiveHotelPartner(opts({...event,siteId:'other'},repo))).reason,'SCOPE_OR_FRESHNESS');ctx={...context,grant:{...context.grant,expiresAt:now}};assert.equal((await receiveHotelPartner(opts(event,repo))).reason,'GRANT');ctx={...context,order:{...context.order,paymentStatus:'paid'}};assert.equal((await receiveHotelPartner(opts(event,repo))).reason,'ORDER_NOT_ELIGIBLE');ctx=context;await receiveHotelPartner(opts(event,repo));assert.equal((await receiveHotelPartner(opts({...event,id:'event-2'},repo))).reason,'BUSINESS_REFERENCE_COLLISION');assert.equal(repo.count().partners,1)}finally{repo.close()}
}));
test('SERVICES requires matching provider and allowed transition; journal only',async t=>setup(t,async path=>{
 const s={...scope,sourceApp:'naxa-services'},k={...key,...s},e={...s,id:'service-1',occurredAt:990,payload:{requestRef:'req',providerId:'p',offerId:'offer',type:'accepted',expectedVersion:0,evidenceRef:'proof'}};
 const ctx={grant:{...context.grant,...s,providerId:'p'},handoff:{id:'h',organizationId:'org',siteId:'site',providerId:'p',offerId:'offer',partnerRequestRef:'req',ownerApp:'naxa-services',version:0,updatedAt:900,state:'submitted'}};
 const repo=openPartnerLab({path,loadContext:async()=>ctx});try{assert.equal((await receiveHotelPartner(opts({...e,payload:{...e.payload,providerId:'wrong'}},repo,k))).status,'review_required');assert.equal((await receiveHotelPartner(opts({...e,payload:{...e.payload,type:'completed'}},repo,k))).reason,'TRANSITION_DENIED');assert.equal((await receiveHotelPartner(opts(e,repo,k))).status,'recorded');assert.equal((await receiveHotelPartner(opts({...e,id:'service-2'},repo,k))).reason,'BUSINESS_REFERENCE_COLLISION');assert.equal(repo.count().partners,1)}finally{repo.close()}
}));
for(const targetApp of ['naxa-hotel','campus237'])test('SECURITY durable review and replay '+targetApp,async t=>setup(t,async path=>{
 const s={sourceApp:'naxa-security',targetApp,organizationId:'org',siteId:'site'},e={...s,id:'incident',zoneId:'zone',cameraId:'camera',type:'smoke',confidence:.9,occurredAt:990};
 const k={...s,status:'active',secret,expiresAt:2000,grantId:'g'};
 let privateZone=true;
 const load=async()=>({grant:{...s,id:'g',status:'active',expiresAt:2000},zone:{...s,id:'zone',videoAuthorized:true,privateZone,cameraIds:['camera']},policy:{...s,status:'approved',version:'v1',minConfidence:.8,maxAgeMs:100},priorRefs:[]});
 const open=()=>openPartnerLab({path,loadContext:async()=>null,loadActiveKey:async()=>k,lockVerifiedContext:load});
 let repo=open();const call=()=>receiveSignedSecurity({...signed(e),repository:repo,now});
 try{assert.equal((await call()).reason,'ZONE_NOT_AUTHORIZED');privateZone=false;assert.equal((await call()).status,'queued_for_human_review')}finally{repo.close()}
 repo=open();try{assert.equal((await call()).reason,'INVALID_EVENT_OR_REPLAY');assert.equal(repo.count().reviews,1)}finally{repo.close()}
}));
const room='11111111-1111-1111-1111-111111111111',member='22222222-2222-2222-2222-222222222222';
const meeting={id:'meeting',schoolId:'school',organizerId:'organizer',mode:'video',state:'confirmed',start:900,end:1500};
const input={meeting,actor:{id:'actor'},invitation:{meetingId:'meeting',schoolId:'school',actorId:'actor',status:'accepted',identityVerified:true,expiresAt:1400},provider:{appId:'widemeet',schoolId:'school',status:'approved',contractVerified:true,privacyVerified:true,roomRef:room,meetingId:'meeting',expiresAt:1300}};
const cred={actorId:'actor',schoolId:'school',roomRef:room,memberId:member,token:'a'.repeat(64),expiresAt:1200};
const endpoint='https://example.invalid/functions/v1/widemeet-room/read';
const good={id:room,response:'accepted',lobbyRequired:true,recording:'off',status:'open'};
test('WIDEMEET reuses read endpoint; no token or participants returned',async()=>{
 const read=createWideMeetStatus({endpoint,clock:()=>now,resolveCredential:async()=>cred,fetchImpl:async(u,o)=>{assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body),{app_id:'WIDEMEET',room_id:room});return Response.json({...good,participants:['private']})}});
 const result=await read(input);assert.equal(result.status,'provider_room_verified');assert.equal(result.tokenIssued,false);assert.equal('participants' in result,false);
});
test('WIDEMEET wrong identity, recording, room mismatch and revoked invitation fail closed',async()=>{
 let c=cred,r=good;let calls=0;const read=createWideMeetStatus({endpoint,clock:()=>now,resolveCredential:async()=>c,fetchImpl:async()=>{calls++;return Response.json(r)}});
 assert.equal((await read({...input,invitation:{...input.invitation,status:'revoked'}})).reason,'INVITATION_REQUIRED');c={...cred,schoolId:'wrong'};assert.equal((await read(input)).reason,'PROVIDER_IDENTITY');assert.equal(calls,0);c=cred;r={...good,recording:'on'};assert.equal((await read(input)).reason,'ROOM_POLICY');r={...good,id:member};assert.equal((await read(input)).reason,'ROOM_POLICY');r={...good,status:'unknown'};assert.equal((await read(input)).reason,'ROOM_POLICY');r={...good,recordingStatus:{phase:'active'}};assert.equal((await read(input)).reason,'ROOM_POLICY');
});
