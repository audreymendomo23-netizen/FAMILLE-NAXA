// Adapted from WideMeet private storage pattern. Server only; no hosted bucket is created here.
export function nsRecordingKey(meetingId,requestId){
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
 if(typeof meetingId!=="string"||typeof requestId!=="string"||!uuid.test(meetingId)||!uuid.test(requestId))throw Error("INVALID_RECORDING_SCOPE");
 return meetingId+"/"+requestId+".ogg";
}

export function createNsPrivateRecordingStorage({supabaseUrl,serviceKey,fetcher=fetch,digest,deadline=()=>AbortSignal.timeout(30000)}){
 // This adapter is server-only. The database must be the source of the
 // recording metadata and the caller must enforce consent/retention policy.
 if(typeof supabaseUrl!=="string"||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(supabaseUrl)||typeof serviceKey!=="string"||!serviceKey||typeof digest!=="function")throw Error("INVALID_STORAGE_CONFIG");
 const base=supabaseUrl.replace(/\/$/,""),bucket="ns-meeting-recordings",max=128*1024*1024;
 const call=(path,options={})=>fetcher(base+"/storage/v1/"+path,{...options,headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,...options.headers},cache:"no-store",redirect:"error",signal:deadline()});
 async function privateBucket(){const r=await call("bucket/"+bucket);if(!r.ok||(await r.json())?.public!==false)throw Error("RECORDING_BUCKET_NOT_PRIVATE");}
 function meta(row){
  const key=nsRecordingKey(row?.meetingId,row?.requestId);
  if(!Number.isSafeInteger(row.bytes)||row.bytes<1000||row.bytes>max||typeof row.sha256!=="string"||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error("INVALID_RECORDING_METADATA");
  return key;
 }
 async function integrity(row,bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length!==row.bytes||bytes[0]!==79||bytes[1]!==103||bytes[2]!==103||bytes[3]!==83||await digest(bytes)!==row.sha256)throw Error("RECORDING_INTEGRITY_FAILED");
 }
 async function download(row,key){
  const r=await call("object/authenticated/"+bucket+"/"+key);
  if(!r.ok||!r.body)throw Error("RECORDING_UNAVAILABLE");
  const reader=r.body.getReader(),out=new Uint8Array(row.bytes);let offset=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;if(!(value instanceof Uint8Array)||offset+value.length>out.length)throw Error("RECORDING_SIZE_MISMATCH");out.set(value,offset);offset+=value.length;}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}
  finally{reader.releaseLock?.();}
  if(offset!==row.bytes)throw Error("RECORDING_SIZE_MISMATCH");
  await integrity(row,out);return out;
 }
 async function put(row,bytes){
  const key=meta(row);await integrity(row,bytes);await privateBucket();
  const r=await call("object/"+bucket+"/"+key,{method:"POST",headers:{"Content-Type":"audio/ogg","x-upsert":"false","Cache-Control":"no-store"},body:bytes});
  if(!r.ok)throw Error("RECORDING_UPLOAD_UNCONFIRMED");
  // A storage write is not evidence of valid content until the stored bytes
  // have been downloaded and verified. A failed verification is quarantined:
  // no automatic delete, no ready status, trusted worker must reconcile it.
  await download(row,key);return {key,bytes:row.bytes,sha256:row.sha256,verified:true};
 }
 async function read(row,authorize){
  const key=meta(row);if(typeof authorize!=="function"||await authorize(row)!==true)throw Error("RECORDING_FORBIDDEN");
  await privateBucket();const bytes=await download(row,key);
  if(await authorize(row)!==true)throw Error("RECORDING_FORBIDDEN");
  return bytes; // proxy only; never return the service key or a permanent URL
 }
 return {put,read};
}
