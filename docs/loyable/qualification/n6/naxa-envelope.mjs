// Both directions: signed bounded HTTPS envelope, replay-safe idempotency enforced in persistence.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyNaxaEnvelope(req,secret,now=Date.now()){
 if(req.method!=="POST"||typeof secret!=="string"||secret.length<32)throw Error("denied");
 const timestamp=req.headers.get("x-naxa-timestamp")??"",id=req.headers.get("idempotency-key")??"",sig=req.headers.get("x-naxa-signature")??"";
 if(!/^\d{10}$/.test(timestamp)||Math.abs(now/1000-Number(timestamp))>300||!uuid.test(id)||! /^[a-f0-9]{64}$/.test(sig))throw Error("denied");
 const raw=await req.text();if(raw.length>65536)throw Error("denied");
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
 const signature=Uint8Array.from(sig.match(/../g),x=>parseInt(x,16));
 if(!await crypto.subtle.verify("HMAC",key,signature,new TextEncoder().encode(timestamp+"."+id+"."+raw)))throw Error("denied");
 const body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body)||body.app!=="loyable")throw Error("denied");return {id,body};
}
export function createNaxaReceiver({secret,receive}){
 return async req=>{try{const {id,body}=await verifyNaxaEnvelope(req,secret);const result=await receive(id,body);if(typeof result!=="string"||!result)return Response.json({acknowledged:false},{status:409});return Response.json({acknowledged:true,idempotency_key:id,remote_ref:result},{headers:{"Cache-Control":"no-store"}})}catch{return Response.json({acknowledged:false},{status:403})}};
}
