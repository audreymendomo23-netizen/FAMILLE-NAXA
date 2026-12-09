// Fetch-compatible server boundary. Inject real authentication and transaction adapter before activation.
export function createCommandHttp({appId,authenticate,execute,repository,handlers,clock=Date.now}={}){
 if(!['naxa-hotel','campus237'].includes(appId)||typeof authenticate!=='function'||typeof execute!=='function'||!repository||!handlers||typeof clock!=='function')throw Error('COMMAND_HTTP_CONFIGURATION');
 const json=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
 return async function handle(req){
  if(req.method!=='POST')return json({status:'rejected',reason:'METHOD'},405);
  const token=req.headers.get('authorization');if(!token||!/^Bearer [^\s]{1,8192}$/.test(token))return json({status:'rejected',reason:'AUTH_REQUIRED'},401);
  if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return json({status:'rejected',reason:'CONTENT_TYPE'},415);
  let command;try{const reader=req.body?.getReader();if(!reader)return json({status:'rejected',reason:'EMPTY_BODY'},400);let size=0;const parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return json({status:'rejected',reason:'BODY_TOO_LARGE'},413)}parts.push(value)}const buf=new Uint8Array(size);let offset=0;for(const p of parts){buf.set(p,offset);offset+=p.length}command=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf))}catch{return json({status:'rejected',reason:'INVALID_BODY'},400)}
  if(!command||command.appId!==appId)return json({status:'rejected',reason:'APP_SCOPE'},403);
  if(Object.keys(command).sort().join(',')!=='action,aggregateId,appId,commandId,expectedVersion,organizationId,siteId')return json({status:'rejected',reason:'INVALID_COMMAND'},400);
  try{const session=await authenticate(token.slice(7),appId,command);if(!session||session.appId!==appId)return json({status:'rejected',reason:'AUTH_REQUIRED'},401);const result=await execute({command,session,now:clock(),repository,handlers});if(!result||!['committed','conflict','rejected'].includes(result.status))return json({status:'retry'},503);if(result.status==='rejected'&&['INVALID_COMMAND','NOT_AUTHORIZED','ADAPTER_REQUIRED','HANDLER_REQUIRED'].includes(result.reason))return json({status:'rejected',reason:result.reason},403);return json({status:result.status,command,actorId:session.userId,deviceId:session.deviceId,...(result.status==='committed'?{version:result.version}:{}),...(result.status==='rejected'?{reason:'BUSINESS_REVIEW'}:{})},result.status==='committed'?200:result.status==='conflict'?409:422)}catch{return json({status:'retry'},503)}
 };
}
