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
