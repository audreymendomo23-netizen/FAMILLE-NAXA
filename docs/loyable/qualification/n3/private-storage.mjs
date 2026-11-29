// Service-only private staging substrate; never creates a maintenance order or landlord-visible document.
export const privateActions=["private_attachment_put","private_attachment_get","private_attachment_delete"];
const BUCKET="loyable-private-staging",MAX=2*1024*1024;
function decode(value){if(typeof value!=="string"||value.length>Math.ceil(MAX/3)*4||!value.length||!/^[A-Za-z0-9+/]+={0,2}$/.test(value)||value.length%4!==0)throw Error("invalid_base64");const b=Uint8Array.from(atob(value),x=>x.charCodeAt(0));if(!b.length||b.length>MAX)throw Error("invalid_size");return b}
function encode(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function mimeOf(b){if(b.length>=5&&String.fromCharCode(...b.subarray(0,5))==="%PDF-")return "application/pdf";if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return "image/jpeg";if(b.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x))return "image/png";return null}
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export async function privateAttachment({action,body,account,membership,base,serviceKey,fetcher,reply,deny}){
 const path=[account.org_id,account.id,membership.id,body.attachment_id].join("/");
 const root=base+"/storage/v1/object/",headers={apikey:serviceKey,Authorization:"Bearer "+serviceKey};
 const read=()=>fetcher(root+"authenticated/"+BUCKET+"/"+path,{headers,redirect:"error",cache:"no-store"});
 async function existing(){const r=await read();if(r.status===404)return null;if(r.status===400){const j=await r.json().catch(()=>null);if(j?.statusCode==="404"||j?.statusCode===404||j?.error==="not_found")return null}if(!r.ok)deny();const b=new Uint8Array(await r.arrayBuffer());if(b.length>MAX||!mimeOf(b))deny();return b}
 if(action==="private_attachment_get"){const b=await existing();return b?reply(200,{mime:mimeOf(b),content:encode(b)}):reply(404,{message:"Document indisponible."})}
 if(action==="private_attachment_delete"){
  const old=await existing();if(!old)return reply(200,{deleted:true});
  const r=await fetcher(root+BUCKET+"/"+path,{method:"DELETE",headers,redirect:"error",cache:"no-store"});if(!r.ok)deny();return reply(200,{deleted:true});
 }
 const bytes=decode(body.content);if(mimeOf(bytes)!==body.mime)deny();
 const prior=await existing();if(prior)return same(prior,bytes)?reply(200,{stored:true}):reply(409,{message:"Conflit de contenu."});
 const r=await fetcher(root+BUCKET+"/"+path,{method:"POST",headers:{...headers,"Content-Type":body.mime,"x-upsert":"false"},body:bytes,redirect:"error",cache:"no-store"});
 if(!r.ok){const current=await existing();if(!current)deny();return same(current,bytes)?reply(200,{stored:true}):reply(409,{message:"Conflit de contenu."})}
 const confirmed=await existing();if(!confirmed||!same(confirmed,bytes))deny();return reply(200,{stored:true});
}
