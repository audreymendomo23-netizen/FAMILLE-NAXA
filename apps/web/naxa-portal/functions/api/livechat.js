import {products} from '../../catalogue.mjs';
const project='https://idupfjbkwjcavyisxteo.supabase.co';
const allowed=new Set(['general',...products.map(p=>p.slug)]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hex=/^[0-9a-f]{64}$/;
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
async function smallJson(req){const rd=req.body?.getReader();if(!rd)throw Error('body');let n=0;const parts=[];try{for(;;){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>12000){await rd.cancel();throw Error('size');}parts.push(value);}}finally{rd.releaseLock();}const bytes=new Uint8Array(n);let pos=0;for(const chunk of parts){bytes.set(chunk,pos);pos+=chunk.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
export async function handleChat(request,env,fetcher=fetch){
 const origin=new URL(request.url).origin;
 const key=env.NAXA_CHAT_SERVICE_KEY, salt=env.NAXA_CHAT_RATE_SECRET;
 if(env.NAXA_CHAT_ENABLED!=='1'||typeof key!=='string'||!key||typeof salt!=='string'||salt.length<32)return json({available:false},503);
 if(request.method==='GET')return json({available:true});
 if(request.method!=='POST')return json({error:'METHOD'},405);
 if(request.headers.get('origin')!==origin||!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'DENIED'},403);
 const ip=request.headers.get('CF-Connecting-IP');if(!ip||ip.length>64)return json({error:'DENIED'},403);
 let d;try{d=await smallJson(request);}catch{return json({error:'INVALID'},400);}
 if(!d||!['start','send','read'].includes(d.action)||typeof d.thread!=='string'||!uuid.test(d.thread)||typeof d.token!=='string'||!hex.test(d.token))return json({error:'INVALID'},400);
 if(d.action==='start'&&!allowed.has(d.product))return json({error:'INVALID'},400);
 if(d.action!=='read'&&(typeof d.message!=='string'||!uuid.test(d.message)||typeof d.body!=='string'||!d.body.trim()||d.body.trim().length>2000))return json({error:'INVALID'},400);
 async function rpc(name,body){const headers={apikey:key,'content-type':'application/json'};if(!key.startsWith('sb_secret_'))headers.authorization='Bearer '+key;const r=await fetcher(project+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('upstream');return r.json();}
 try{const enc=new TextEncoder();const secret=await crypto.subtle.importKey('raw',enc.encode(salt),{name:'HMAC',hash:'SHA-256'},false,['sign']);const digest=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',secret,enc.encode(ip))),b=>b.toString(16).padStart(2,'0')).join('');
 if(await rpc('naxa_control_chat_rate_take',{p_key:digest,p_action:d.action})!==true)return json({error:'RATE'},429);
 const messages=await rpc('naxa_control_chat_visitor',{p_action:d.action,p_thread:d.thread,p_token:d.token,p_product:d.action==='start'?d.product:null,p_message:d.action==='read'?null:d.message,p_body:d.action==='read'?null:d.body.trim()});
 if(!Array.isArray(messages))throw Error('response');return json({messages});
 }catch{return json({error:'UNAVAILABLE'},503);}
}
export const onRequest=({request,env})=>handleChat(request,env);
