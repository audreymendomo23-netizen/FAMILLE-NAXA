import {commandEnvelope} from './duo-command-contract.mjs';
import {openOfflineQueue} from './duo-offline-queue.mjs';
import {createConnectedWorkspace} from './duo-connected-workspace.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const equal=(a,b)=>a&&b&&['appId','organizationId','userId','deviceId'].every(k=>a[k]===b[k]);
const keys=['appId','organizationId','siteId','aggregateId','commandId','action','expectedVersion'];
async function boundedJson(res,max){const reader=res.body?.getReader();if(!reader)throw Error('EMPTY_RESPONSE');let size=0;const chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('RESPONSE_LIMIT')}chunks.push(value)}const data=new Uint8Array(size);let off=0;for(const c of chunks){data.set(c,off);off+=c.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))}
export async function openBrowserHost({appId,indexedDB,origin,fetchImpl=fetch,clock=Date.now}={}){
 const url=new URL(origin);if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw Error('SECURE_ORIGIN_REQUIRED');
 const queue=await openOfflineQueue({indexedDB,appId,clock});let snapshot=null,closed=false,revision=0;
 const valid=s=>!closed&&s?.appId===appId&&s.status==='active'&&s.deviceActive===true&&uuid(s.organizationId)&&uuid(s.userId)&&uuid(s.deviceId)&&Array.isArray(s.siteIds)&&s.siteIds.length>0&&s.siteIds.every(uuid)&&Array.isArray(s.permissions)&&Number.isSafeInteger(s.expiresAt)&&s.expiresAt>clock();
 const getSession=async()=>valid(snapshot?.session)?snapshot.session:null;
 const refresh=async()=>{
  if(closed)throw Error('HOST_CLOSED');const currentRevision=++revision;
  let res;try{res=await fetchImpl(new URL('/api/duo/workspace',url),{credentials:'same-origin',cache:'no-store',redirect:'error'})}catch{if(closed||currentRevision!==revision)throw Error('SUPERSEDED_REFRESH');if(valid(snapshot?.session))return {session:snapshot.session,offline:true};throw Error('SESSION_REQUIRED')}
  if(closed||currentRevision!==revision)throw Error('SUPERSEDED_REFRESH');
  if(!res.ok){snapshot=null;throw Error('SESSION_REQUIRED')}
  let next;try{next=await boundedJson(res,131072)}catch{if(currentRevision===revision)snapshot=null;throw Error('INVALID_RESPONSE')}
  if(closed||currentRevision!==revision)throw Error('SUPERSEDED_REFRESH');
  if(!valid(next?.session)||!Array.isArray(next.commands)||next.commands.length>200){snapshot=null;throw Error('SESSION_REQUIRED')}
  const session=next.session;const refs=next.commands.filter(c=>commandEnvelope({command:c,session,now:clock()}).status==='eligible_for_transaction');
  snapshot={session,commands:refs};return {session,offline:false};
 };
 const send=async c=>{
  const requestRevision=revision;const before=await getSession();if(!before||commandEnvelope({command:c,session:before,now:clock()}).status!=='eligible_for_transaction')return null;
  try{
   const res=await fetchImpl(new URL('/api/duo/command',url),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(c),credentials:'same-origin',cache:'no-store',redirect:'error'});
   if([401,403].includes(res.status)){if(requestRevision===revision){revision++;snapshot=null}return null}
   if(![200,409,422].includes(res.status))return null;
   const ack=await boundedJson(res,4096),current=await getSession();
   if(requestRevision!==revision||!equal(before,current)||commandEnvelope({command:c,session:current,now:clock()}).status!=='eligible_for_transaction'||ack.actorId!==before.userId||ack.deviceId!==before.deviceId||!keys.every(k=>ack.command?.[k]===c[k])||ack.status!==({200:'committed',409:'conflict',422:'rejected'})[res.status]||res.status===200&&ack.version!==c.expectedVersion+1)return null;
   return ack;
  }catch{return null}
 };
 return {refresh,workspace(siteId){if(!valid(snapshot?.session)||!snapshot.session.siteIds.includes(siteId))throw Error('SITE_REQUIRED');
  // Cached references are memory-only. A reload without network cannot restore a session.
  return createConnectedWorkspace({appId,siteId,queue,send,getSession,clock,loadReferences:async()=>snapshot?.commands??[]})},
  close(){closed=true;revision++;snapshot=null;queue.close()}};
}
