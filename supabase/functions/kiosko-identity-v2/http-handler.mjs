// Host-only handler. The source context must come from trusted infrastructure, not request fields.
const fields=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
export function createKioskoIdentityHandler({integration,origins}){
 if(!integration||!Array.isArray(origins)||!origins.length||origins.some(o=>new URL(o).origin!==o||!o.startsWith('https://')))throw Error('IDENTITY_HTTP_CONFIG');
 return async(req,context)=>{
  const origin=req.headers.get('Origin'),allowed=origins.includes(origin);
  const reply=(status,body)=>new Response(status===204?null:JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Pragma':'no-cache','Vary':'Origin','X-Content-Type-Options':'nosniff',...(allowed?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}:{})}});
  const deny=()=>reply(400,{ok:false,error:'REQUEST_DENIED'});
  if(origin&&!allowed)return reply(403,{ok:false,error:'REQUEST_DENIED'});if(req.method==='OPTIONS')return reply(204,null);
  if(req.method!=='POST'||req.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json'||!context)return deny();
  try{
   const reader=req.body?.getReader();if(!reader)return deny();let size=0,parts=[];try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>4096){await reader.cancel();return deny()}parts.push(x.value)}}finally{reader.releaseLock()}
   const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length}const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   if(fields(b,'action,code,identifier')&&b.action==='begin'){const r=await integration.begin(b.identifier,b.code,context);return reply(r.ok?200:400,r)}
   if(fields(b,'action,fields,ticket')&&b.action==='complete'){const r=await integration.complete(b.ticket,b.fields,context);return reply(r.ok?200:400,r)}
   if(fields(b,'action,identifier,password')&&b.action==='login'){const r=await integration.login(b.identifier,b.password,context);return reply(200,{ok:true,...r})}
   return deny();
  }catch{return deny()}
 };
}
