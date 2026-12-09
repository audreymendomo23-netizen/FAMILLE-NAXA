// Recovered from My NAXA 1fd8016286379f094c59595bd4096e045c765a7d; candidate, not deployed.
// Candidate common identity policy. No production adapter is wired to this module yet.
// Allocation and uniqueness must be enforced atomically by the identity registry, not this formatter.
export const prefixes=Object.freeze({
 'naxa-services':'NS',naxa:'NX','naxa-security':'NSEC','naxa-hotel':'NH',
 grillad:'GR',loyable:'LY',bootik:'BK',zipple:'ZP',cotiz:'CT',kiosko:'KS',
 widemeet:'WM',jobly:'JB',campus237:'CP'
});
export function loginBase(app,verifiedFamilyName){
 if(!Object.hasOwn(prefixes,app)||typeof verifiedFamilyName!=='string')throw Error('IDENTITY_INPUT');
 const clean=verifiedFamilyName.trim().normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase();
 // Non-Latin names need a verified transliteration, not an empty/truncated identity.
 if(!/^[A-Z][A-Z '\u2019-]*$/.test(clean))throw Error('VERIFIED_LATIN_NAME_REQUIRED');
 const name=clean.replace(/[^A-Z]+/g,'-').replace(/-$/,'');
 if(name.length<2||name.length>40)throw Error('NAME_LENGTH');
 return prefixes[app]+'-'+name;
}
export function loginCandidate(app,verifiedFamilyName,sequence=1){
 if(!Number.isSafeInteger(sequence)||sequence<1||sequence>999999)throw Error('COLLISION_SEQUENCE');
 const base=loginBase(app,verifiedFamilyName);
 return sequence===1?base:base+'-'+sequence;
}
export function canonicalLogin(value){
 if(typeof value!=='string')return null;
 const v=value.trim().toUpperCase();
 const m=/^([A-Z]{2,4})-([A-Z]+(?:-[A-Z]+)*)(?:-([2-9]|[1-9][0-9]{1,5}))?$/.exec(v);
 return m&&Object.values(prefixes).includes(m[1])&&m[2].length>=2&&m[2].length<=40?v:null;
}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
export function generateTemporaryPassword(random=globalThis.crypto){
 if(!random?.getRandomValues)throw Error('SECURE_RANDOM_REQUIRED');
 const limit=256-(256%alphabet.length);
 for(let attempt=0;attempt<128;attempt++){
  let s='';
  for(let round=0;round<128&&s.length<16;round++){
   const bytes=random.getRandomValues(new Uint8Array(32));
   for(const b of bytes){if(b<limit&&s.length<16)s+=alphabet[b%alphabet.length]}
  }
  if(s.length!==16)throw Error('SECURE_RANDOM_UNAVAILABLE');
  if(/[A-Z]/.test(s)&&/[a-z]/.test(s)&&/[2-9]/.test(s))return s.match(/.{4}/g).join('-');
 }
 throw Error('SECURE_RANDOM_UNAVAILABLE');
}
export function validPersonalPassword(value,temporary){
 return typeof value==='string'&&Array.from(value).length>=8&&Array.from(value).length<=64&&new TextEncoder().encode(value).length<=72&&/[a-z]/.test(value)&&/[A-Z]/.test(value)&&/[0-9]/.test(value)&&value!==temporary;
}
