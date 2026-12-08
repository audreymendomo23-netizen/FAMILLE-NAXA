// GRILLAD port of NAXA Identity V2 common policy (3632bdbafc7279c5248c7ca1c999ac96030fbc64).
// Candidate only: no endpoint, storage, account mutation or flag activation here.
export function canonicalGrilladV2Identifier(value){
 if(typeof value!=='string')return null;
 const login=value.trim().normalize('NFKC').toUpperCase();
 const suffix=login.slice(3);
 return login.startsWith('GR-')&&suffix.length>=2&&suffix.length<=46&&/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(suffix)&&!/^GR-[0-9A-F]{20}$/.test(login)?login:null;
}
export const validGrilladActivationCode=value=>typeof value==='string'&&/^[0-9]{6}$/.test(value);
export function validGrilladV2Password(value){
 return typeof value==='string'&&Array.from(value).length>=8&&Array.from(value).length<=64&&new TextEncoder().encode(value).length<=72&&/\S/u.test(value);
}
// These are UI fields, NOT a wire protocol. The native gateway remains authoritative.
export function activationFields(identifier,code){
 const normalized=canonicalGrilladV2Identifier(identifier);
 return normalized&&validGrilladActivationCode(code)?{identifier:normalized,code}:null;
}
export function setupFields(fields){
 if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).sort().join(',')!=='confirmation,identifier,password')return {ok:false,error:'INVALID_SETUP_FIELDS'};
 const identifier=canonicalGrilladV2Identifier(fields.identifier);
 if(!identifier)return {ok:false,error:'INVALID_IDENTIFIER'};
 if(!validGrilladV2Password(fields.password))return {ok:false,error:'INVALID_PASSWORD'};
 if(fields.password!==fields.confirmation)return {ok:false,error:'PASSWORD_MISMATCH'};
 return {ok:true,fields:{identifier,password:fields.password,confirmation:fields.confirmation}};
}
