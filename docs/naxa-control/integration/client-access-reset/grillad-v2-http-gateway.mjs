// Server-only candidate. The trustedContext is supplied by server infrastructure,
// NOT parsed from request headers, query parameters or body. No route registration here.
import {canonicalPersonalLogin,validActivationCode,validateSetup,ACTIVATION} from './identity-v2.mjs';
const ticket=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const fields=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys;
async function boundedJson(req){
 if(!req.body)throw Error('INVALID_REQUEST');
 const reader=req.body.getReader();let n=0;const parts=[];
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>4096){await reader.cancel();throw Error('INVALID_REQUEST');}parts.push(value);}
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(n);let pos=0;for(const p of parts){bytes.set(p,pos);pos+=p.length;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function createGrilladV2HttpGateway({lifecycle,resolveTrustedContext,allowCompletion,origins=[]}){
 if(typeof lifecycle?.begin!=='function'||typeof lifecycle?.complete!=='function'||typeof resolveTrustedContext!=='function'||typeof allowCompletion!=='function'||!Array.isArray(origins))throw Error('GR_V2_GATEWAY_CONFIG');
 const allowed=new Set(origins.map(o=>{const u=new URL(o);if(u.protocol!=='https:'||u.origin!==o)throw Error('GR_V2_GATEWAY_ORIGIN');return o;}));
 return async function handle(req,serverContext){
  const origin=req.headers.get('origin'),cors=origin&&allowed.has(origin);
  const headers={'content-type':'application/json','cache-control':'no-store','pragma':'no-cache','vary':'Origin','x-content-type-options':'nosniff',...(cors?{'access-control-allow-origin':origin,'access-control-allow-headers':'content-type','access-control-allow-methods':'POST, OPTIONS'}:{})};
  const reply=(status,data)=>new Response(status===204?null:JSON.stringify(data),{status,headers});
  const deny=()=>reply(400,{ok:false,error:'ACTIVATION_DENIED'});
  if(origin&&!cors)return reply(403,{ok:false,error:'ACTIVATION_DENIED'});
  if(req.method==='OPTIONS')return reply(204,null);
  if(req.method!=='POST')return reply(405,{ok:false,error:'ACTIVATION_DENIED'});
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return deny();
  try{
   const b=await boundedJson(req);
   const context=await resolveTrustedContext(serverContext);
   if(context==null)return deny();
   if(fields(b,'action,code,identifier')&&b.action==='begin'){
    const identifier=canonicalPersonalLogin('grillad',b.identifier);
    if(!identifier||!validActivationCode(b.code))return deny();
    const r=await lifecycle.begin({identifier,code:b.code,rateContext:context});
    if(r?.ok!==true||r.identifier!==identifier||!ticket(r.ticket)||r.expiresIn!==ACTIVATION.sessionTtlSeconds)return deny();
    return reply(200,{ok:true,identifier,ticket:r.ticket,expiresIn:r.expiresIn});
   }
   if(fields(b,'action,fields,ticket')&&b.action==='complete'){
    if(!ticket(b.ticket))return deny();
    // Completion budget must be persistent and independent of caller-controlled fields.
    if(await allowCompletion(context)!==true)return deny();
    const form=validateSetup('grillad',b.fields);
    if(!form.ok)return reply(400,{ok:false,error:form.error});
    const r=await lifecycle.complete({ticket:b.ticket,fields:b.fields});
    if(r?.ok===true&&r.identifier===form.identifier)return reply(200,{ok:true,identifier:form.identifier});
    const safe=new Set(['IDENTIFIER_UNAVAILABLE','PASSWORD_REJECTED','ACTIVATION_REVIEW_REQUIRED']);
    return safe.has(r?.error)?reply(400,{ok:false,error:r.error}):deny();
   }
   return deny();
  }catch{return deny();}
 };
}
