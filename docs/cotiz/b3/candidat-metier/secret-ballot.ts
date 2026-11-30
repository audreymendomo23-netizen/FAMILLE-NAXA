// Candidate secret ballot domain, RFC 9474. No runtime/HTTP route, no activation.
// Reference: https://www.rfc-editor.org/rfc/rfc9474.html
// Dependency pinned for future integration: npm:@cloudflare/blindrsa-ts@0.4.6.
// An issuer and an anonymous collector MUST use isolated stores and operator permissions.
// No common logs, no raw identity in collector, no raw ballot in issuer.
import { RSABSSA } from "npm:@cloudflare/blindrsa-ts@0.4.6";
const suite=RSABSSA.SHA384.PSS.Randomized();
const enc=new TextEncoder();
const dec=new TextDecoder("utf-8",{fatal:true});
type Scope={election:string;round:1|2;cohort:string;weight:number;keyId:string};
type ElectionPolicy={scope:Scope;issueFrom:number;issueUntil:number;voteFrom:number;voteUntil:number;eligibleCount:number;privacyMinimum:number;choices:readonly string[];allowBlank:boolean;allowAbstain:boolean};
type KeySet={signingPublic:CryptoKey;signingPrivate?:CryptoKey;tallyPublic:CryptoKey};
type IssueStore={
 // Atomically checks verified current session and frozen electorate (stable account), reserves one blind request per election/round,
 // binds server-derived cohort/weight, stores only blinded request/response, and replays exactly the same blinded request.
 issueOnce(input:{election:string;round:number;member:string;session:string;cohort:string;blind:Uint8Array},sign:()=>Promise<Uint8Array>):Promise<Uint8Array>;
};
type AnonymousStore={
 // Atomically stores only spent credential digest and ciphertext, never member/session/IP/precise time.
 // Same digest + same ciphertext returns same receipt; different ciphertext on same credential is rejected.
 insertOnce(input:{scope:Scope;spent:string;ciphertext:Uint8Array}):Promise<{receipt:string}>;
};
function assert(condition:unknown,message:string):asserts condition{if(!condition)throw Error(message)}
function validScope(s:Scope){assert(/^[0-9a-f-]{36}$/.test(s.election)&&[1,2].includes(s.round)&&/^[a-zA-Z0-9_-]{1,80}$/.test(s.cohort)&&Number.isSafeInteger(s.weight)&&s.weight>0&&/^[a-zA-Z0-9_-]{1,80}$/.test(s.keyId),"invalid_scope")}
function safePolicy(p:ElectionPolicy){validScope(p.scope);assert(Number.isSafeInteger(p.privacyMinimum)&&p.privacyMinimum>=2&&p.eligibleCount>=p.privacyMinimum,"cohort_too_small");assert(p.issueFrom<p.issueUntil&&p.issueUntil<=p.voteFrom&&p.voteFrom<p.voteUntil,"phases_overlap");assert(p.choices.length>0&&new Set(p.choices).size===p.choices.length&&p.choices.every(x=>/^[0-9a-f-]{36}$/.test(x)),"invalid_choices")}
const scopeText=(s:Scope)=>JSON.stringify(["COTIZ-B3-SECRET-1",s.election,s.round,s.cohort,s.weight,s.keyId]);
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
const randomHex=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(b:Uint8Array){return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new Uint8Array(b))))}
export function generateIssuerKeys(){return suite.generateKey({publicExponent:Uint8Array.from([1,0,1]),modulusLength:3072})}
export async function prepareCredential(p:ElectionPolicy,key:CryptoKey){
 safePolicy(p);const nonce=randomHex();
 const message=enc.encode(JSON.stringify([scopeText(p.scope),nonce]));
 const prepared=suite.prepare(message);
 const {blindedMsg,inv}=await suite.blind(key,prepared);
 return {prepared,blindedMsg,inv};
}
export async function issueCredential(p:ElectionPolicy,key:CryptoKey,store:IssueStore,member:string,session:string,blind:Uint8Array,now:number){
 safePolicy(p);assert(now>=p.issueFrom&&now<p.issueUntil,"issuance_closed");
 assert(blind.length===384,"invalid_blind");
 return store.issueOnce({election:p.scope.election,round:p.scope.round,member,session,cohort:p.scope.cohort,blind},()=>suite.blindSign(key,blind));
}
export async function finalizeCredential(key:CryptoKey,prepared:Uint8Array,blindSignature:Uint8Array,inv:Parameters<typeof suite.finalize>[3]){
 return suite.finalize(key,prepared,blindSignature,inv);
}
function decodeCredential(p:ElectionPolicy,prepared:Uint8Array){
 // RFC9474 randomized variant prefixes 32 random octets.
 const message=JSON.parse(dec.decode(prepared.slice(32)));
 assert(Array.isArray(message)&&message.length===2&&message[0]===scopeText(p.scope)&&typeof message[1]==="string"&&/^[a-f0-9]{64}$/.test(message[1]),"credential_scope");
 return message[1] as string;
}
function validChoice(p:ElectionPolicy,choice:string){return p.choices.includes(choice)||(choice==="blank"&&p.allowBlank)||(choice==="abstain"&&p.allowAbstain)}
export async function sealBallot(p:ElectionPolicy,tallyPublic:CryptoKey,choice:string){
 safePolicy(p);assert(validChoice(p,choice),"invalid_choice");
 // Randomized OAEP; scope is authenticated as label, choice remains encrypted until close.
 return new Uint8Array(await crypto.subtle.encrypt({name:"RSA-OAEP",label:enc.encode(scopeText(p.scope))},tallyPublic,enc.encode(choice)));
}
export async function acceptAnonymous(p:ElectionPolicy,keys:KeySet,store:AnonymousStore,input:{prepared:Uint8Array;signature:Uint8Array;ciphertext:Uint8Array},now:number){
 safePolicy(p);assert(now>=p.voteFrom&&now<p.voteUntil,"vote_closed");assert(input.prepared.length<=1024&&input.signature.length===384&&input.ciphertext.length===384,"invalid_envelope");
 assert(await suite.verify(keys.signingPublic,input.signature,input.prepared),"invalid_signature");
 const nonce=decodeCredential(p,input.prepared);
 return store.insertOnce({scope:p.scope,spent:await digest(enc.encode(scopeText(p.scope)+"|"+nonce)),ciphertext:input.ciphertext});
}
export async function aggregateAfterClose(p:ElectionPolicy,tallyPrivate:CryptoKey,ciphertexts:readonly Uint8Array[],now:number){
 safePolicy(p);assert(now>=p.voteUntil,"not_closed");
 // No output per ballot or cohort. The caller must combine cohorts before any release.
 assert(ciphertexts.length<=p.eligibleCount,"too_many_ballots");
 const counts:Record<string,number>={};let valid=0,invalid=0;
 for(const c of ciphertexts){try{const choice=dec.decode(await crypto.subtle.decrypt({name:"RSA-OAEP",label:enc.encode(scopeText(p.scope))},tallyPrivate,new Uint8Array(c)));if(!validChoice(p,choice)){invalid++;continue}counts[choice]=(counts[choice]||0)+p.scope.weight;valid++}catch{invalid++}}
 return {valid,invalid,counts,weight:p.scope.weight};
}
// Deliberately not an official secret-election service: durable independent stores, key ceremony,
// proof of well-formed encrypted ballot, batch mixing and suppression against differencing / singular weights
// are mandatory before official activation. No fallback to nominative ballots.
