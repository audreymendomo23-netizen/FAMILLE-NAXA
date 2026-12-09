// Recovered from My NAXA fec14b80a248cace8189d5c75f8912c20cba51ba; candidate, not deployed.
// Server-only orchestration. No production activation until a durable store and native adapter are qualified.
import {ACTIVATION,canonicalPersonalLogin,generateActivationCode,validActivationCode,validateSetup} from './identity-v2.mjs';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const encoder=new TextEncoder();
const randomHex=(c,n)=>hex(c.getRandomValues(new Uint8Array(n)));
const isTicket=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
// Durable store contract:
// issue: authenticate creator and resolve native pending account; invalidate previous generation atomically;
// exchange: count failures durably, compare digest, consume code, bind setup ticket to account/application;
// reserve: atomically claim ticket + alias; distinguish unavailable alias vs invalid/expired/replayed ticket;
// finish: finalize only after verified native rotation, atomically switch alias and retire old alias;
// uncertain: keep reservation and access closed, require reconciler; no blind retry.
export function createActivationV2({store,adapters,key,crypto=globalThis.crypto}){
 if(!crypto?.subtle||!crypto?.getRandomValues||!(key instanceof Uint8Array)||key.length<32||!store||!adapters)throw Error('ACTIVATION_CONFIGURATION');
 const macKey=crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const mac=async parts=>hex(new Uint8Array(await crypto.subtle.sign('HMAC',await macKey,encoder.encode(JSON.stringify(parts)))));
 const adapter=app=>Object.hasOwn(adapters,app)?adapters[app]:null;
 const denied={ok:false,error:'ACTIVATION_DENIED'};
 return {
  async issue({app,actor,request}){
   const engine=adapter(app);if(!engine)return denied;
   // Native server authorization is mandatory; client cannot choose user ID or bypass permission checks.
   const pending=await engine.authorizeIssue(actor,request);
   if(!pending||!canonicalPersonalLogin(app,pending.identifier))return denied;
   const code=generateActivationCode(crypto);
   const identifier=canonicalPersonalLogin(app,pending.identifier);
   const digest=await mac(['activation-code-v2',app,identifier,code]);
   const result=await store.issue({app,actor,pending,digest,ttl:ACTIVATION.codeTtlSeconds,attempts:ACTIVATION.attempts});
   return result?.ok===true?{ok:true,identifier,code,expiresIn:ACTIVATION.codeTtlSeconds}:denied;
  },
  async begin({app,identifier,code,rateContext}){
   const engine=adapter(app),login=canonicalPersonalLogin(app,identifier);
   if(!engine||!login||!validActivationCode(code))return denied;
   // IP/device limits are independent of the per-account persistent attempt counter.
   if(await engine.allowAttempt(rateContext,login)!==true)return denied;
   const ticket=randomHex(crypto,32);
   const result=await store.exchange({app,identifier:login,codeDigest:await mac(['activation-code-v2',app,login,code]),ticketDigest:await mac(['activation-ticket-v2',app,ticket]),ttl:ACTIVATION.sessionTtlSeconds});
   return result?.ok===true?{ok:true,identifier:login,ticket,expiresIn:ACTIVATION.sessionTtlSeconds}:denied;
  },
  async complete({app,ticket,fields}){
   const engine=adapter(app);if(!engine||!isTicket(ticket))return denied;
   const form=validateSetup(app,fields);if(!form.ok)return form;
   if(await engine.passwordAllowed(fields.password)!==true)return {ok:false,error:'PASSWORD_REJECTED'};
   // No old password, activation code, user ID or organization accepted from browser.
   const reserved=await store.reserve({app,ticketDigest:await mac(['activation-ticket-v2',app,ticket]),identifier:form.identifier});
   if(!reserved?.ok)return reserved?.error==='IDENTIFIER_UNAVAILABLE'?{ok:false,error:'IDENTIFIER_UNAVAILABLE'}:denied;
   // Access must stay closed throughout native mutation and exact proof/commit.
   try{
    const proof=await engine.rotateAndVerify(reserved,fields.password);
    if(!proof||proof.verified!==true||proof.operation!==reserved.operation)throw Error('NATIVE_PROOF_REQUIRED');
    if(await store.finish({app,reserved,proof})!==true)throw Error('COMMIT_UNCERTAIN');
    return {ok:true,identifier:form.identifier};
   }catch{
    await store.uncertain({app,reserved}).catch(()=>{});
    return {ok:false,error:'ACTIVATION_REVIEW_REQUIRED'};
   }
  }
 };
}
