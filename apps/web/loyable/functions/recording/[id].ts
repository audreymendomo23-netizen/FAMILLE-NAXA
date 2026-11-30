// Same-origin streaming bridge. Short-lived media token is sent in an authorization header, never in a URL.
export async function onRequest(context:{request:Request;env:Record<string,string>;params:{id:string}}){
 const {request:req,env}=context,id=context.params.id;
 if(req.method!=="GET"||req.headers.get("sec-fetch-site")==="cross-site"||!/^[0-9a-f-]{36}$/i.test(id))return new Response(null,{status:403});
 const token=req.headers.get("authorization")??"";if(!/^Bearer [a-f0-9]{64}$/.test(token))return new Response(null,{status:403});
 let target:URL;try{target=new URL(env.LOYABLE_AUTH_URL.replace(/\/$/,"")+"/recording/read/"+id);if(target.protocol!=="https:"||target.username||target.password||target.search||target.hash)throw Error();}catch{return new Response(null,{status:503})}
 const r=await fetch(target,{headers:{Authorization:token,apikey:env.LOYABLE_PUBLIC_KEY},redirect:"error",cache:"no-store"});
 if(!r.ok)return new Response(null,{status:r.status,headers:{"Cache-Control":"no-store"}});
 return new Response(r.body,{headers:{"Content-Type":"video/mp4","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
