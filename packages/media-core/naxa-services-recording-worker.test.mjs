import {test} from 'node:test';
import {createNsRecordingWorker} from './naxa-services-recording-worker.mjs';
async function workerRecipe(){
 const assert=(v,msg)=>{if(!v)throw Error(msg);};
 const id="70000000-0000-4000-8000-000000000105",requestId="70000000-0000-4000-8000-000000000106",room="ns-"+id;
 let p={meetingId:id,requestId,open:true,allConsented:false,noticeConfirmed:true,membershipVerified:true,retainAllowed:true};
 let row=null,runs=[],starts=0,stops=0,completed=0;
 const ledger={active:async()=>row,policy:async()=>p,claim:async()=>row={meetingId:id,requestId,phase:"starting"},bindProvider:async(r,providerId)=>{row={...row,providerId};},confirmActive:async()=>{row.phase="active";},requestStop:async(r,{discard})=>{row={...row,phase:"stopping",discard:row.discard===true||discard};},discard:async()=>{row=null;},complete:async()=>{completed++;row=null;return true;}};
 const egress={list:async()=>runs,startAudioOnly:async(r,q)=>{assert(r===room&&q===requestId,"scope");starts++;const run={id:"egress-test",room,status:"starting"};runs=[run];return run;},stop:async()=>{stops++;runs[0].status="ending";}};
 const w=createNsRecordingWorker({ledger,egress,finalize:async()=>({verified:true,meetingId:id,requestId})});
 assert((await w.reconcile(id)).status==="idle"&&starts===0,"no consent");
 p={...p,allConsented:true,noticeConfirmed:false};assert((await w.reconcile(id)).status==="idle"&&starts===0,"no notice");
 p={...p,noticeConfirmed:true};const both=await Promise.all([w.reconcile(id),w.reconcile(id)]);assert(both.every(x=>x.status==="starting")&&starts===1,"single claim");
 runs[0].status="active";assert((await w.reconcile(id)).status==="recording","confirmed active");
 p={...p,allConsented:false,retainAllowed:false};assert((await w.reconcile(id)).status==="stop_pending"&&stops===1&&row.discard,"revocation");
 runs[0].status="complete";assert((await w.reconcile(id)).status==="discarded"&&completed===0,"discard on withdrawal");
 runs=[];p={...p,allConsented:true,retainAllowed:true};await w.reconcile(id);runs[0].status="active";await w.reconcile(id);p={...p,stopRequested:true};await w.reconcile(id);runs[0].status="complete";assert((await w.reconcile(id)).status==="ready"&&completed===1,"verified ordinary stop");
 return 7;
}
test('consent, notice, idempotency, provider receipt and retention (doubles)',async()=>{await workerRecipe();});
