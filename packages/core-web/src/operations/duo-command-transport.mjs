import {commandEnvelope} from './duo-command-contract.mjs';
// No persistence of credentials; fetch without redirect or cookies. Host injects current trusted session.
export function createCommandTransport({endpoint,origin,getSession,getToken,fetchImpl=fetch,clock=Date.now}={}){
 const url=new URL(endpoint,origin),base=new URL(origin);
 if(url.protocol!=='https:'||url.origin!==base.origin||url.username||url.password||url.hash||url.search||typeof getSession!=='function'||typeof getToken!=='function')throw Error('TRANSPORT_CONFIGURATION');
 const fields=['appId','organizationId','siteId','commandId','aggregateId','action','expectedVersion'];
 return async command=>{
  const session=await getSession();if(commandEnvelope({command,session,now:clock()}).status!=='eligible_for_transaction')return null;
  const token=await getToken(session);if(typeof token!=='string'||!token||/\s/.test(token))return null;
  const fresh=await getSession();if(fresh?.userId!==session.userId||fresh?.deviceId!==session.deviceId||commandEnvelope({command,session:fresh,now:clock()}).status!=='eligible_for_transaction')return null;
  try{const res=await fetchImpl(url.href,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(command),redirect:'error',credentials:'omit',cache:'no-store'});
   if(![200,409,422].includes(res.status)||!res.headers.get('content-type')?.startsWith('application/json'))return null;
   const reader=res.body?.getReader();if(!reader)return null;let size=0;const chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let off=0;for(const chunk of chunks){bytes.set(chunk,off);off+=chunk.length}const ack=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   const current=await getSession();if(current?.userId!==session.userId||current?.deviceId!==session.deviceId||commandEnvelope({command,session:current,now:clock()}).status!=='eligible_for_transaction')return null;
   if(!ack||ack.actorId!==session.userId||ack.deviceId!==session.deviceId||!fields.every(k=>ack.command?.[k]===command[k])||ack.status!==({200:'committed',409:'conflict',422:'rejected'})[res.status]||res.status===200&&ack.version!==command.expectedVersion+1)return null;
   return ack;
  }catch{return null}
 };
}
