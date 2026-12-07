import {nsRoom,createNsMediaReconciler,validateSourcedMinutes} from './naxa-services-lifecycle.mjs';
import {test} from 'node:test';
async function recipe(){
 const id="70000000-0000-4000-8000-000000000105",room=nsRoom(id);
 const assert=(x)=>{if(!x)throw Error("RECIPE_ASSERTION_FAILED");};
 const rejects=async(f)=>{let caught=false;try{await f();}catch{caught=true;}assert(caught);};
 let people=[{identity:"a",permission:{canPublishSources:[1,2],canPublish:true,canSubscribe:true,canPublishData:false}},{identity:"b",permission:{canPublishSources:[1],canPublish:true,canSubscribe:true,canPublishData:false}}];let removed=[];
 const svc={listParticipants:async r=>{assert(r===room);return people.slice();},removeParticipant:async(r,i)=>{assert(r===room);removed.push(i);people=people.filter(p=>p.identity!==i);}};
 const w=createNsMediaReconciler({roomService:svc,readAdmission:async({identity})=>({allowed:true,room,identity,sessionActive:identity==="a",sources:["camera","microphone"]})});
 const result=await w.reconcile(id);assert(result.checked===2&&result.revoked===1&&removed[0]==="b");
 const limited=createNsMediaReconciler({roomService:svc,readAdmission:async({identity})=>({allowed:true,room,identity,sessionActive:true,sources:["camera"]})});
 assert((await limited.reconcile(id)).revoked===1);
 people=[{identity:"c",permission:{canPublishSources:[1],canPublish:true,canSubscribe:true,canPublishData:false}}];
 const offline=createNsMediaReconciler({roomService:svc,readAdmission:async()=>{throw Error("db unavailable");}});
 assert((await offline.reconcile(id)).revoked===1);
 people=[{identity:"d"}];const failure=createNsMediaReconciler({roomService:{...svc,removeParticipant:async()=>{}},readAdmission:async()=>null});
 await rejects(()=>failure.reconcile(id));await rejects(()=>w.reconcile("wm-"+id));
 const segments=[{id:"s1",meetingId:id,consentVerified:true,text:"Le budget sera revu vendredi."}];
 const proposal=[{kind:"discussion",sourceId:"s1",quote:"Le budget sera revu vendredi."}];
 assert(validateSourcedMinutes({meetingId:id,segments,proposal}).status==="draft_requires_human_review");
 await rejects(()=>validateSourcedMinutes({meetingId:id,segments,proposal:[{...proposal[0],quote:"Budget approuvé."}]}));
 await rejects(()=>validateSourcedMinutes({meetingId:id,segments:[{...segments[0],consentVerified:false}],proposal}));
 await rejects(()=>validateSourcedMinutes({meetingId:id,segments:[{...segments[0],meetingId:"other"}],proposal}));
 return 9;
}
test('isolated provider and source contract, not live SFU',async()=>{await recipe();});

test('bounded concurrent admission and verified eviction using existing provider adapter',async()=>{
 const id="70000000-0000-4000-8000-000000000105",room=nsRoom(id);
 const assert=(v)=>{if(!v)throw Error("RECIPE_ASSERTION_FAILED");};
 const permission={canPublishSources:[1],canPublish:true,canSubscribe:true,canPublishData:false};
 let people=Array.from({length:6},(_,i)=>({identity:"member-"+i,permission})),active=0,peak=0,release=[];
 const svc={listParticipants:async()=>people.slice(),removeParticipant:async(r,i)=>{assert(r===room);people=people.filter(p=>p.identity!==i);}};
 const worker=createNsMediaReconciler({roomService:svc,concurrency:3,readAdmission:async()=>{
  active++;peak=Math.max(peak,active);await new Promise(resolve=>release.push(resolve));active--;return null;
 }});
 const task=worker.reconcile(id);assert(worker.reconcile(id)===task);
 for(let batch=0;batch<2;batch++){
  for(let spin=0;spin<100&&release.length<3;spin++)await new Promise(resolve=>setImmediate(resolve));
  assert(release.length===3&&active===3);release.splice(0).forEach(resolve=>resolve());
 }
 const result=await task;assert(peak===3&&result.checked===6&&result.revoked===6&&people.length===0);
});
test('provider receipt remains mandatory after parallel removal',async()=>{
 const id="70000000-0000-4000-8000-000000000105";
 const people=[{identity:"a"},{identity:"b"}];
 const worker=createNsMediaReconciler({roomService:{listParticipants:async()=>people,removeParticipant:async()=>{}},readAdmission:async()=>null});
 let failed=false;try{await worker.reconcile(id);}catch(e){failed=e.message==="SFU_REVOCATION_UNCONFIRMED";}
 if(!failed)throw Error("FALSE_PROVIDER_RECEIPT");
});
