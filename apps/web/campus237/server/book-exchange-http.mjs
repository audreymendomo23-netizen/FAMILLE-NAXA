// Optional parent gateway. Host must resolve a current authenticated adult session and school, never a client-supplied actor.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const json=(b,status=200)=>new Response(JSON.stringify(b),{status,headers:{'content-type':'application/json','cache-control':'no-store, private','x-content-type-options':'nosniff'}});
const fields={catalogue:['yearId'],browse:['yearId','grade','subject','edition','condition','ownOfferId','mode','network','maxPriceXaf','pageSize','cursor'],mine:['section','pageSize','cursor'],publish:['offer'],propose:['exchangeId','ownOfferId','otherOfferId','targetSchoolId','compensationXaf','payer'],transition:['exchangeId','exchangeSchoolId','event'],withdraw:['offerId','expectedVersion'],subscribe:['watch'],unsubscribe:['watchId'],alerts:[],sendMessage:['exchangeSchoolId','exchangeId','messageId','text'],conversation:['exchangeSchoolId','exchangeId','pageSize','cursor'],reportExchange:['exchangeSchoolId','exchangeId','reportId','reason','messageId'],stagePhoto:['offerId','photoId','base64'],photosForOffer:['offerSchoolId','offerId'],photoContent:['offerSchoolId','offerId','photoId'],removePhoto:['photoId','expectedVersion']};
const reviewFields={networkHoldQueue:[],reviewNetworkHold:['kind','referenceId','eventId','expectedVersion','reviewRef'],moderationQueue:[],moderationPhotoContent:['photoId'],reviewExchangeReport:['reportId','expectedVersion','outcome','reviewRef'],reviewPhoto:['photoId','expectedVersion','outcome','reviewRef']};
export function createBookExchangeHttp({origin,lab,service,resolveSession,moderation=false,clock=Date.now}={}){
 const allowedFields=moderation?reviewFields:fields;if(moderation&&!service)throw Error('MODERATION_CONFIGURATION');
 if(!service&&(typeof resolveSession!=='function'||!lab)||service&&typeof service.execute!=='function')throw Error('HOST_CONFIGURATION');
 const valid=s=>s?.appId==='campus237'&&s.role==='parent'&&s.verified===true&&uuid(s.actorId)&&uuid(s.schoolId)&&uuid(s.deviceId)&&Number.isSafeInteger(s.expiresAt)&&s.expiresAt>clock();
 return async req=>{
 const u=new URL(req.url);if(u.pathname!==(moderation?'/api/campus/book-moderation':'/api/campus/book-exchange')||u.origin!==new URL(origin).origin||u.protocol!=='https:'||u.search||req.method!=='POST'||req.headers.get('origin')!==u.origin||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('content-type')?.split(';')[0]!=='application/json')return json({status:'denied'},403);
 try{const a=service?null:await resolveSession(req);if(!service&&!valid(a))return json({status:'session_required'},401);
 const reader=req.body?.getReader();if(!reader)return json({status:'invalid'},400);let size=0,parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>(service&&!moderation?2900000:98304)){await reader.cancel();return json({status:'invalid'},413)}parts.push(value)}const bytes=new Uint8Array(size);let off=0;for(const p of parts){bytes.set(p,off);off+=p.length}let body;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return json({status:'invalid'},400)}
 if(!body||typeof body!=='object'||!Object.hasOwn(allowedFields,body.action)||Object.keys(body).some(k=>k!=='action'&&!allowedFields[body.action].includes(k)))return json({status:'invalid'},400);
 if(size>16384&&body.action!=='stagePhoto')return json({status:'invalid'},413);
 if(service){const args=Object.fromEntries(allowedFields[body.action].map(k=>[k,body[k]]));const result=await service.execute(req,body.action,args);return json(result,['SESSION','PARENT_GRANT','SCHOOL_SCOPE'].includes(result?.reason)?401:result?.status==='rejected'?422:200)}
 const b=await resolveSession(req);if(!valid(b)||['actorId','schoolId','deviceId'].some(k=>a[k]!==b[k]))return json({status:'session_required'},401);
 const args=Object.fromEntries(allowedFields[body.action].map(k=>[k,body[k]]));const result=await lab[body.action]({...args,schoolId:b.schoolId,actorId:b.actorId});return json(result,result?.status==='rejected'?422:200);
 }catch{return json({status:'unavailable'},503)}
 };
}
