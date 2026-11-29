// NAXA SERVICES: Egress orchestration candidate, adapted from WideMeet recording lifecycle. No hosted activation. Ledger and provider adapters must be trusted and durable.
export function createNsRecordingWorker({ledger,egress,finalize}){
 if(!ledger||!egress||typeof finalize!=="function")throw Error("NS_RECORDING_CONFIG");
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
 const locks=new Map();
 const allowed=(p,id)=>p?.meetingId===id&&uuid.test(p.requestId??"")&&p.open===true&&p.allConsented===true&&p.noticeConfirmed===true&&p.membershipVerified===true;
 const room=id=>"ns-"+id;
 const checkRow=(r,id)=>r?.meetingId===id&&uuid.test(r.requestId??"")&&["starting","active","stopping"].includes(r.phase);
 async function stop(row,discard){
  await ledger.requestStop(row,{discard});
  // A lost start response can conceal an active provider recording. Reconcile by
  // opaque room before allowing a new claim; never treat a failed stop as success.
  const runs=await egress.list(room(row.meetingId));
  if(!Array.isArray(runs))throw Error("NS_EGRESS_LIST_UNCONFIRMED");
  for(const run of runs){
   if(run.room!==room(row.meetingId)||typeof run.id!=="string"||!run.id)throw Error("NS_EGRESS_SCOPE");
   if(["starting","active","ending"].includes(run.status)&&run.status!=="ending")await egress.stop(run.id);
  }
  return {status:"stop_pending"};
 }
 async function tick(id){
  let row=await ledger.active(id);
  if(row&&!checkRow(row,id))throw Error("NS_RECORDING_LEDGER_SCOPE");
  let p;
  try{p=await ledger.policy(id);}catch(e){
   if(row)await stop(row,true);
   throw e;
  }
  if(row){
   if(row.phase==="stopping"){
    const runs=await egress.list(room(id));if(!Array.isArray(runs))throw Error("NS_EGRESS_LIST_UNCONFIRMED");
    if(runs.some(r=>r.room!==room(id)))throw Error("NS_EGRESS_SCOPE");
    if(runs.some(r=>["starting","active","ending"].includes(r.status)))return stop(row,row.discard===true||p?.retainAllowed!==true);
    const complete=runs.find(r=>r.id===row.providerId&&r.status==="complete");
    // A normal stop is distinct from withdrawn consent. The trusted ledger
    // must independently recheck retention when it commits the verified object.
    if(!complete||row.discard===true||p?.retainAllowed!==true){await ledger.discard(row);return {status:"discarded"};}
    const receipt=await finalize(row,complete);
    if(receipt?.verified!==true||receipt.meetingId!==id||receipt.requestId!==row.requestId)throw Error("NS_RECORDING_UNVERIFIED");
    const saved=await ledger.complete(row,receipt);
    if(saved!==true)throw Error("NS_RECORDING_FINALIZATION_UNCONFIRMED");
    return {status:"ready"};
   }
   if(!allowed(p,id)||p.requestId!==row.requestId||p.stopRequested===true||!row.providerId)return stop(row,!allowed(p,id)||p.requestId!==row.requestId||!row.providerId);
   const runs=await egress.list(room(id));if(!Array.isArray(runs)||runs.some(r=>r.room!==room(id)))throw Error("NS_EGRESS_LIST_UNCONFIRMED");
   const active=runs.find(r=>r.id===row.providerId&&r.status==="active");
   if(!active){if(runs.some(r=>r.id===row.providerId&&r.status==="starting"))return {status:"starting"};return stop(row,true);}
   await ledger.confirmActive(row);return {status:"recording"};
  }
  if(!allowed(p,id)||p.stopRequested===true)return {status:"idle"};
  const runs=await egress.list(room(id));
  if(!Array.isArray(runs)||runs.some(r=>r.room!==room(id)))throw Error("NS_EGRESS_LIST_UNCONFIRMED");
  if(runs.some(r=>["starting","active","ending"].includes(r.status)))throw Error("NS_EGRESS_ORPHAN_REQUIRES_RECONCILIATION");
  // claim must be a durable compare-and-set that revalidates consent and owns
  // the unique active request; a null result means another worker won.
  row=await ledger.claim(id,p.requestId);
  if(!row)return {status:"claim_unavailable"};
  if(!checkRow(row,id)||row.phase!=="starting"||row.requestId!==p.requestId)throw Error("NS_RECORDING_CLAIM_SCOPE");
  try{
   const fresh=await ledger.policy(id);
   if(!allowed(fresh,id)||fresh.requestId!==row.requestId||fresh.stopRequested===true)return await stop(row,true);
   const run=await egress.startAudioOnly(room(id),row.requestId);
   if(run?.room!==room(id)||typeof run.id!=="string"||!run.id)throw Error("NS_EGRESS_START_UNCONFIRMED");
   await ledger.bindProvider(row,run.id);
   row={...row,providerId:run.id};
   const after=await ledger.policy(id);
   if(!allowed(after,id)||after.requestId!==row.requestId||after.stopRequested===true)return await stop(row,true);
   return {status:"starting"};
  }catch(e){await stop(row,true);throw e;}
 }
 return {reconcile(id){if(typeof id!=="string"||!uuid.test(id))throw Error("NS_RECORDING_SCOPE");if(locks.has(id))return locks.get(id);const task=tick(id).finally(()=>locks.delete(id));locks.set(id,task);return task;}};
}
