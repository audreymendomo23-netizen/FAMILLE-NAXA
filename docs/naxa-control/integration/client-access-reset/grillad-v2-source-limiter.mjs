// Source context must be resolved by trusted server infrastructure, never an unverified client header.
// Use a stable canonical network source, not login/device strings chosen by a caller.
export function createProductV2SourceLimiter({app,transport,key,resolveTrustedSource,crypto=globalThis.crypto}){
 if(!['grillad','naxa-services'].includes(app))throw Error('V2_SOURCE_APP');
 if(typeof transport?.takeSource!=='function'||typeof resolveTrustedSource!=='function'||!(key instanceof Uint8Array)||key.length<32||!crypto?.subtle)throw Error('GR_V2_SOURCE_CONFIG');
 const encoder=new TextEncoder();
 const mac=crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return async function allowAttempt(context){
  try{
   const source=await resolveTrustedSource(context);
   if(typeof source!=='string'||source.length<1||source.length>256)return false;
   const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',await mac,encoder.encode(JSON.stringify(['activation-source-v2',app,source]))));
   const digest=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
   return await transport.takeSource({app,digest})===true;
  }catch{return false;}
 };
}

export function createGrilladV2SourceLimiter(options){return createProductV2SourceLimiter({...options,app:'grillad'});}
