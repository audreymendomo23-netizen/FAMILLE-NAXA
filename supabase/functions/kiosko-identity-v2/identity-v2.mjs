// Recovered from My NAXA e858e751c85781e6775709cd6871327712f24eee; candidate, not deployed.
// V2 candidate. Keep historical aliases and adapters intact until each engine is qualified.
import {prefixes,loginBase} from './identity-standard.mjs';
export const v2Prefixes=Object.freeze({...prefixes,'naxa-control':'MN','naxa360':'N360'});
export const ACTIVATION=Object.freeze({codeDigits:6,codeTtlSeconds:600,sessionTtlSeconds:300,attempts:5});
export function initialLogin(app,name,sequence=1){
 if(!Number.isSafeInteger(sequence)||sequence<1||sequence>999999)throw Error('COLLISION_SEQUENCE');
 const base=app==='naxa-control'||app==='naxa360'?loginBase('naxa',name).replace(/^NX-/,v2Prefixes[app]+'-'):loginBase(app,name);
 return base+(sequence===1?'':String(sequence));
}
export function canonicalPersonalLogin(app,value){
 if(typeof value!=='string'||!Object.hasOwn(v2Prefixes,app))return null;
 const login=value.trim().normalize('NFKC').toUpperCase();
 const prefix=v2Prefixes[app]+'-';
 if(!login.startsWith(prefix))return null;
 const suffix=login.slice(prefix.length);
 return /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(suffix)&&suffix.length>=2&&suffix.length<=46?login:null;
}
export const validActivationCode=value=>typeof value==='string'&&/^[0-9]{6}$/.test(value);
export function generateActivationCode(random=globalThis.crypto){
 if(!random?.getRandomValues)throw Error('SECURE_RANDOM_REQUIRED');
 // Rejection sampling avoids modulo bias, preserves leading zeroes.
 const limit=Math.floor(2**32/1000000)*1000000;
 for(let i=0;i<128;i++){
  const value=random.getRandomValues(new Uint32Array(1))[0];
  if(value<limit)return String(value%1000000).padStart(6,'0');
 }
 throw Error('SECURE_RANDOM_UNAVAILABLE');
}
export function validPersonalPasswordV2(value){
 return typeof value==='string'&&Array.from(value).length>=8&&Array.from(value).length<=64&&new TextEncoder().encode(value).length<=72&&/\S/u.test(value);
}
// The setup form contains precisely the three user-editable fields.
// It intentionally never accepts the initial code, old password, or caller-supplied user ID.
export function validateSetup(app,fields){
 if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).sort().join(',')!=='confirmation,identifier,password')return {ok:false,error:'INVALID_SETUP_FIELDS'};
 const identifier=canonicalPersonalLogin(app,fields.identifier);
 if(!identifier)return {ok:false,error:'INVALID_IDENTIFIER'};
 if(!validPersonalPasswordV2(fields.password))return {ok:false,error:'INVALID_PASSWORD'};
 if(fields.password!==fields.confirmation)return {ok:false,error:'PASSWORD_MISMATCH'};
 return {ok:true,identifier};
}
