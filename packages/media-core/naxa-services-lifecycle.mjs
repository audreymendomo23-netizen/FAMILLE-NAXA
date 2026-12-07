// NAXA SERVICES candidate; requires trusted session-aware admission reader and private LiveKit RoomServiceClient. Not a standalone activation.
export function nsRoom(id){if(typeof id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw Error("INVALID_NS_ROOM");return "ns-"+id;}

export function createNsMediaReconciler({roomService,readAdmission,timeoutMs=3000,concurrency=8}){
 if(typeof roomService?.listParticipants!=="function"||typeof roomService?.removeParticipant!=="function"||typeof readAdmission!=="function")throw Error("INVALID_MEDIA_RECONCILER");
 if(!Number.isSafeInteger(concurrency)||concurrency<1||concurrency>32||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw Error("INVALID_MEDIA_RECONCILER_LIMIT");
 const locks=new Map();
 async function bounded(call){let t;try{return await Promise.race([Promise.resolve().then(call),new Promise((_,reject)=>{t=setTimeout(()=>reject(Error("MEDIA_TIMEOUT")),timeoutMs);})]);}finally{clearTimeout(t);}}
 async function tick(meetingId){
  const room=nsRoom(meetingId);
  const participants=await bounded(()=>roomService.listParticipants(room));
  if(!Array.isArray(participants))throw Error("INVALID_PROVIDER_PARTICIPANTS");
  const revoked=[],failures=[];
  async function check(p){
   if(typeof p?.identity!=="string"||!p.identity){failures.push("INVALID_IDENTITY");return;}
   // Permission check must be authoritative and bound to the active session.
   let grant=null;try{grant=await bounded(()=>readAdmission({meetingId,room,identity:p.identity}));}catch{}
   const raw=p.permission?.canPublishSources;
   const names={1:"camera",2:"microphone",3:"screen_share",4:"screen_share_audio"};
   const current=Array.isArray(raw)?raw.map(x=>typeof x==="number"?names[x]:x):null;
   const valid=grant?.allowed===true&&grant.room===room&&grant.identity===p.identity&&grant.sessionActive===true&&Array.isArray(grant.sources)&&current&&current.length>0&&current.every(x=>grant.sources.includes(x))&&p.permission?.canPublish===true&&p.permission?.canSubscribe===true&&p.permission?.canPublishData===false;
   if(valid)return;
   try{await bounded(()=>roomService.removeParticipant(room,p.identity));revoked.push(p.identity);}catch{failures.push(p.identity);}
  }
  // Bound parallelism so one unresponsive admission check does not delay every
  // other participant; keep the existing per-room reconciliation lock.
  for(let offset=0;offset<participants.length;offset+=concurrency){
   await Promise.all(participants.slice(offset,offset+concurrency).map(check));
  }
  if(failures.length)throw Error("SFU_REVOCATION_UNCONFIRMED:"+failures.length);
  // Provider receipt, not merely local intent; removed identities must be absent.
  if(revoked.length){const after=await bounded(()=>roomService.listParticipants(room));if(!Array.isArray(after)||after.some(x=>revoked.includes(x.identity)))throw Error("SFU_REVOCATION_UNCONFIRMED");}
  return {checked:participants.length,revoked:revoked.length};
 }
 return {reconcile(id){nsRoom(id);if(locks.has(id))return locks.get(id);const p=tick(id).finally(()=>locks.delete(id));locks.set(id,p);return p;}};
}

export function validateSourcedMinutes({meetingId,segments,proposal}){
 nsRoom(meetingId);
 if(!Array.isArray(segments)||!segments.length||segments.length>10000||!Array.isArray(proposal)||proposal.length<1||proposal.length>100)throw Error("INVALID_MINUTES");
 const source=new Map();
 for(const s of segments){if(s?.meetingId!==meetingId||s.consentVerified!==true||typeof s.id!=="string"||!s.id||source.has(s.id)||typeof s.text!=="string"||!s.text.trim()||s.text.length>10000)throw Error("INVALID_SOURCE");source.set(s.id,s.text);}
 // Restrict machine proposal to source-verbatim extracts. A human may write
 // interpretations later; this validator cannot attest semantic entailment.
 return {meetingId,status:"draft_requires_human_review",items:proposal.map(p=>{
  if(!p||!["discussion","decision","action"].includes(p.kind)||typeof p.sourceId!=="string"||typeof p.quote!=="string"||!p.quote.trim()||p.quote.length>2000||!source.get(p.sourceId)?.includes(p.quote))throw Error("UNSUPPORTED_MINUTE");
  return {kind:p.kind,sourceId:p.sourceId,quote:p.quote,requiresHumanReview:true};
 })};
}
