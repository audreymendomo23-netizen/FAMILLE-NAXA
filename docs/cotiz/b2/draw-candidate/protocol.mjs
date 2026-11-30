// COTIZ DRAW v1 — deterministic, portable certificate; no money movement.
import {createHash,createHmac,createPublicKey,createPrivateKey,sign,verify} from 'node:crypto';
import {fetchBeacon} from 'drand-client';
export const VERSION='COTIZ-DRAW-v1';
export const CHAIN=Object.freeze({
 public_key:'868f005eb8e6e4ca0a47c8a77ceaa5309a47978a7c71bc5cce96366b5d7a569937c529eeda66c7293784a9402801af31',
 period:30,genesis_time:1595431050,hash:'8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce',
 groupHash:'176f93498eac9ca337150b46d21dd58673ea4e3581185f869672e59fa4cb390a',schemeID:'pedersen-bls-chained',metadata:Object.freeze({beaconID:'default'})
});
const GAP=600000, APPROVAL_MARGIN=120000, HEX64=/^[a-f0-9]{64}$/, ID=/^[a-f0-9]{32}$/, SIG=/^[a-f0-9]{128}$/;
const fail=code=>{throw new Error(code)};
const insist=(v,code)=>{if(!v)fail(code)};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const integer=n=>Number.isSafeInteger(n);
const isId=v=>typeof v==='string'&&ID.test(v);
const isHash=v=>typeof v==='string'&&HEX64.test(v);
const isSig=v=>typeof v==='string'&&SIG.test(v);
export const sha=v=>createHash('sha256').update(v).digest('hex');
const pack=v=>Buffer.from(JSON.stringify(v),'utf8');
const digest=v=>sha(pack(v));
export const roundTime=r=>{insist(integer(r)&&r>0,'INVALID_ROUND');return (CHAIN.genesis_time+(r-1)*CHAIN.period)*1000};
export const futureRound=t=>{insist(integer(t)&&t>=CHAIN.genesis_time*1000,'INVALID_CLOCK');return Math.ceil((t+GAP-CHAIN.genesis_time*1000)/(CHAIN.period*1000))+1};
const cmp=(a,b)=>a[0]===b[0]?a[1]-b[1]:a[0]<b[0]?-1:1;
function entriesOf(entries){
 insist(Array.isArray(entries)&&entries.length>=2&&entries.length<=10000,'INVALID_ENTRY_COUNT');
 const out=entries.map(e=>{insist(Array.isArray(e)&&e.length===2&&isId(e[0])&&integer(e[1])&&e[1]>=1&&e[1]<=10000,'INVALID_PART');return [e[0],e[1]]}).sort(cmp);
 for(let i=0;i<out.length;i++){const e=out[i],p=out[i-1];insist(e[1]===(p&&p[0]===e[0]?p[1]+1:1),'DUPLICATE_OR_MISSING_PART')}
 insist(new Set(out.map(e=>e[0])).size>=2,'NEED_TWO_MEMBERS');return out;
}
export function makeManifest({group,cycle,rulesHash,entries},now=Date.now(),trust){
 const m={version:VERSION,chain:CHAIN.hash,group,cycle,rulesHash,rule:'ONE_ELIGIBLE_PART_ONE_ENTRY',frozenAt:now,round:futureRound(now),entries:entriesOf(entries),trustHash:trustDigest(trust)};
 validateManifest(m);validateTrust(trust,m);return m;
}
export function validateManifest(m){
 insist(exact(m,['version','chain','group','cycle','rulesHash','rule','frozenAt','round','entries','trustHash']),'INVALID_MANIFEST');
 insist(m.version===VERSION&&m.chain===CHAIN.hash&&isId(m.group)&&isId(m.cycle)&&isHash(m.rulesHash)&&isHash(m.trustHash)&&m.rule==='ONE_ELIGIBLE_PART_ONE_ENTRY','INVALID_PARAMETERS');
 insist(integer(m.frozenAt)&&m.round===futureRound(m.frozenAt),'ROUND_NOT_FIXED');
 insist(JSON.stringify(entriesOf(m.entries))===JSON.stringify(m.entries),'NONCANONICAL_ENTRIES');return m;
}
// Fixed-position arrays, restricted ASCII and safe integers: unambiguous canonical encoding.
export function commitment(m){
 validateManifest(m);return digest([VERSION,'COMMIT',m.chain,m.group,m.cycle,m.rulesHash,m.rule,m.frozenAt,m.round,m.entries,m.trustHash]);
}
export const allowedSigningKey=k=>k.asymmetricKeyType==='ed25519'||(k.asymmetricKeyType==='ec'&&k.asymmetricKeyDetails?.namedCurve==='prime256v1');
const asPublic=key=>{const k=createPublicKey(key);insist(allowedSigningKey(k),'UNSUPPORTED_SIGNING_KEY');return k};
export function signMessage(key,msg){if(typeof key==='string'||Buffer.isBuffer(key))key=createPrivateKey(key);insist(allowedSigningKey(key),'UNSUPPORTED_SIGNING_KEY');return key.asymmetricKeyType==='ed25519'?sign(null,msg,key):sign('sha256',msg,{key,dsaEncoding:'ieee-p1363'})}
export function verifyMessage(key,msg,signature){insist(allowedSigningKey(key),'UNSUPPORTED_SIGNING_KEY');if(signature.length!==64)return false;return key.asymmetricKeyType==='ed25519'?verify(null,msg,key,signature):verify('sha256',msg,{key,dsaEncoding:'ieee-p1363'},signature)}
const keyId=k=>sha(asPublic(k).export({type:'spki',format:'der'}));
// A trusted group snapshot binds every eligible part and every role/key, not just submitted entries.
export function trustDigest(trust){
 insist(exact(trust,['group','cycle','rulesHash','organizer','controller','members'])&&isId(trust.group)&&isId(trust.cycle)&&isHash(trust.rulesHash),'INVALID_TRUST');
 for(const a of [trust.organizer,trust.controller])insist(exact(a,['id','publicKey'])&&isId(a.id),'INVALID_ACTOR');
 insist(trust.organizer.id!==trust.controller.id&&keyId(trust.organizer.publicKey)!==keyId(trust.controller.publicKey),'ROLES_NOT_INDEPENDENT');
 insist(Array.isArray(trust.members)&&trust.members.length>=2&&trust.members.length<=10000,'INVALID_MEMBERS');
 const seen=new Set(),keys=new Set();
 for(const a of trust.members){insist(exact(a,['id','publicKey','parts'])&&isId(a.id)&&!seen.has(a.id)&&integer(a.parts)&&a.parts>=0&&a.parts<=10000,'INVALID_MEMBER');const k=keyId(a.publicKey);insist(!keys.has(k),'DUPLICATE_MEMBER_KEY');seen.add(a.id);keys.add(k)}
 for(const a of [trust.organizer,trust.controller]){const member=trust.members.find(x=>x.id===a.id);insist(member&&keyId(member.publicKey)===keyId(a.publicKey),'ROLE_KEY_NOT_MEMBER')}
 insist(trust.members.reduce((n,x)=>n+x.parts,0)<=10000,'INVALID_ENTRY_COUNT');
 const members=trust.members.map(a=>[a.id,keyId(a.publicKey),a.parts]).sort(cmp);
 return digest([VERSION,'TRUST',trust.group,trust.cycle,trust.rulesHash,[trust.organizer.id,keyId(trust.organizer.publicKey)],[trust.controller.id,keyId(trust.controller.publicKey)],members]);
}
export function validateTrust(trust,m){
 insist(trustDigest(trust)===m.trustHash&&trust.group===m.group&&trust.cycle===m.cycle&&trust.rulesHash===m.rulesHash,'TRUST_SNAPSHOT_MISMATCH');
 const entries=entriesOf(trust.members.flatMap(a=>Array.from({length:a.parts},(_,i)=>[a.id,i+1])));
 insist(JSON.stringify(entries)===JSON.stringify(m.entries),'ELIGIBILITY_SNAPSHOT_MISMATCH');
 return trust;
}
const approvalMessage=(m,role,actor,at)=>pack([VERSION,'APPROVE',commitment(m),role,actor,at]);
export function signApproval(m,role,actor,at,privateKey){
 insist(['organizer','controller'].includes(role)&&isId(actor)&&integer(at),'INVALID_APPROVAL');
 return {role,actor,at,signature:signMessage(privateKey,approvalMessage(m,role,actor,at)).toString('hex')};
}
export function checkApproval(m,a,trust){
 validateTrust(trust,m);
 insist(exact(a,['role','actor','at','signature'])&&['organizer','controller'].includes(a.role)&&trust[a.role].id===a.actor&&integer(a.at)&&a.at>=m.frozenAt&&a.at<=roundTime(m.round)-APPROVAL_MARGIN&&isSig(a.signature),'INVALID_OR_LATE_APPROVAL');
 insist(verifyMessage(asPublic(trust[a.role].publicKey),approvalMessage(m,a.role,a.actor,a.at),Buffer.from(a.signature,'hex')),'BAD_APPROVAL_SIGNATURE');
 return a;
}
export function validateReceipt(receipt,trust){
 insist(exact(receipt,['manifest','commitment','approvals']),'INVALID_RECEIPT');const m=validateManifest(receipt.manifest);
 insist(receipt.commitment===commitment(m)&&Array.isArray(receipt.approvals)&&receipt.approvals.length===2,'INVALID_COMMITMENT');
 insist(receipt.approvals[0].role==='organizer'&&receipt.approvals[1].role==='controller','APPROVAL_ORDER');
 receipt.approvals.forEach(a=>checkApproval(m,a,trust));
 insist(receipt.approvals[0].at<=receipt.approvals[1].at,'APPROVAL_ORDER');
 return receipt;
}
export async function verifyBeacon(beacon,round){
 insist(exact(beacon,['round','randomness','signature','previous_signature'])&&beacon.round===round&&integer(round)&&round>1&&isHash(beacon.randomness)&&/^[a-f0-9]{192}$/.test(beacon.signature)&&/^[a-f0-9]{192}$/.test(beacon.previous_signature),'INVALID_BEACON');
 insist(sha(Buffer.from(beacon.signature,'hex'))===beacon.randomness,'BAD_RANDOMNESS');
 // Official drand ChainClient interface; pinned info and no HTTP during verification.
 const chain={baseUrl:'https://drand.cloudflare.com/'+CHAIN.hash,info:async()=>CHAIN};
 const client={options:{disableBeaconVerification:false,noCache:true,chainVerificationParams:{chainHash:CHAIN.hash,publicKey:CHAIN.public_key}},chain:()=>chain,get:async()=>beacon,latest:async()=>{throw Error('LATEST_FORBIDDEN')}};
 await fetchBeacon(client,round);return beacon;
}
export async function fetchFixedBeacon(round){
 insist(integer(round)&&round>1,'INVALID_ROUND');
 insist(Date.now()>=roundTime(round),'ROUND_NOT_AVAILABLE');
 let error;
 for(const host of ['https://drand.cloudflare.com','https://api.drand.sh']){
  try{
   const r=await fetch(host+'/'+CHAIN.hash+'/public/'+round,{signal:AbortSignal.timeout(10000),redirect:'error'});
   if(!r.ok)fail('BEACON_HTTP');
   const b=await r.json();
   return await verifyBeacon({round:b.round,randomness:b.randomness,signature:b.signature,previous_signature:b.previous_signature},round);
  }catch(e){error=e}
 }
 throw new Error('PINNED_BEACON_UNAVAILABLE',{cause:error});
}
// HMAC-SHA256 expansion with 64-bit rejection sampling, then Fisher–Yates.
// Deterministic and exactly reproducible from the published commitment and verified randomness.
export function permutation(m,randomness){
 insist(isHash(randomness),'INVALID_RANDOMNESS');const c=commitment(m);
 const key=createHmac('sha256',Buffer.from(randomness,'hex')).update(pack([VERSION,'SEED',c])).digest();
 const out=m.entries.map(e=>[...e]);let counter=0n;const space=1n<<64n;
 for(let i=out.length-1;i>0;i--){
  const bound=BigInt(i+1),limit=space-(space%bound);let x;
  do{const buf=Buffer.alloc(8);buf.writeBigUInt64BE(counter++);x=createHmac('sha256',key).update(Buffer.from(VERSION+':SHUFFLE:')).update(buf).digest().readBigUInt64BE(0)}while(x>=limit);
  const j=Number(x%bound);[out[i],out[j]]=[out[j],out[i]];
 }return out;
}
export async function makeCertificate(receipt,beacon,trust){
 validateReceipt(receipt,trust);await verifyBeacon(beacon,receipt.manifest.round);
 return {receipt,beacon,order:permutation(receipt.manifest,beacon.randomness)};
}
export async function verifyCertificate(c,trust,retainedCommitment){
 insist(exact(c,['receipt','beacon','order']),'INVALID_CERTIFICATE');
 const expected=await makeCertificate(c.receipt,c.beacon,trust);
 insist(JSON.stringify(expected.order)===JSON.stringify(c.order),'ORDER_TAMPERED');
 if(retainedCommitment!==undefined)insist(isHash(retainedCommitment)&&retainedCommitment===c.receipt.commitment,'RETAINED_COMMITMENT_MISMATCH');
 return {cryptographicResultVerified:true,retainedCommitmentMatches:retainedCommitment!==undefined,independentTimestampProven:false,commitment:c.receipt.commitment,order:c.order};
}
const challengeMessage=(m,actor,code,evidenceHash,at)=>pack([VERSION,'CONTEST',commitment(m),actor,code,evidenceHash,at]);
export function signContest(m,actor,code,evidenceHash,at,key){
 return {actor,code,evidenceHash,at,signature:signMessage(key,challengeMessage(m,actor,code,evidenceHash,at)).toString('hex')};
}
export function checkContest(m,c,trust,authorizedKey=null){
 validateTrust(trust,m);const member=trust.members.find(a=>a.id===c?.actor);
 insist(exact(c,['actor','code','evidenceHash','at','signature'])&&member&&['ELIGIBILITY','COMMITMENT','RESULT','OTHER'].includes(c.code)&&isHash(c.evidenceHash)&&integer(c.at)&&c.at>=roundTime(m.round)&&isSig(c.signature),'INVALID_CONTEST');
 insist(verifyMessage(asPublic(authorizedKey??member.publicKey),challengeMessage(m,c.actor,c.code,c.evidenceHash,c.at),Buffer.from(c.signature,'hex')),'BAD_CONTEST_SIGNATURE');return c;
}
const resolutionMessage=(m,c,actor,decision,noteHash,at)=>pack([VERSION,'RESOLVE',commitment(m),digest([c.actor,c.code,c.evidenceHash,c.at,c.signature]),actor,decision,noteHash,at]);
export function signResolution(m,c,actor,decision,noteHash,at,key){
 return {actor,decision,noteHash,at,signature:signMessage(key,resolutionMessage(m,c,actor,decision,noteHash,at)).toString('hex')};
}
export function checkResolution(m,c,r,trust,contestKey=null,resolutionKey=null){
 checkContest(m,c,trust,contestKey);
 insist(exact(r,['actor','decision','noteHash','at','signature'])&&r.actor===trust.controller.id&&r.actor!==c.actor&&['REJECTED','UPHELD_MANUAL_REVIEW'].includes(r.decision)&&isHash(r.noteHash)&&integer(r.at)&&r.at>=c.at&&isSig(r.signature),'INVALID_RESOLUTION');
 insist(verifyMessage(asPublic(resolutionKey??trust.controller.publicKey),resolutionMessage(m,c,r.actor,r.decision,r.noteHash,r.at),Buffer.from(r.signature,'hex')),'BAD_RESOLUTION_SIGNATURE');return r;
}
