// From GRILLAD bdbf6b99fa46080b77910ad956c0aca0a0572032; KI prefix is a laboratory candidate, not a production allocation.
// KIOSKO port of NAXA Identity V2 common policy (3632bdbafc7279c5248c7ca1c999ac96030fbc64).
// Candidate only: no endpoint, storage, account mutation or flag activation here.
export function canonicalKioskoV2Identifier(value){
 if(typeof value!=='string')return null;
 const login=value.trim().normalize('NFKC').toUpperCase();
 const suffix=login.slice(3);
 return login.startsWith('KI-')&&suffix.length>=2&&suffix.length<=46&&/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(suffix)&&!/^KI-[0-9A-F]{20}$/.test(login)?login:null;
}
export const validKioskoActivationCode=value=>typeof value==='string'&&/^[0-9]{6}$/.test(value);
export function validKioskoV2Password(value){
 return typeof value==='string'&&Array.from(value).length>=8&&Array.from(value).length<=64&&new TextEncoder().encode(value).length<=72&&/\S/u.test(value);
}
// These are UI fields, NOT a wire protocol. The native gateway remains authoritative.
export function activationFields(identifier,code){
 const normalized=canonicalKioskoV2Identifier(identifier);
 return normalized&&validKioskoActivationCode(code)?{identifier:normalized,code}:null;
}
export function setupFields(fields){
 if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).sort().join(',')!=='confirmation,identifier,password')return {ok:false,error:'INVALID_SETUP_FIELDS'};
 const identifier=canonicalKioskoV2Identifier(fields.identifier);
 if(!identifier)return {ok:false,error:'INVALID_IDENTIFIER'};
 if(!validKioskoV2Password(fields.password))return {ok:false,error:'INVALID_PASSWORD'};
 if(fields.password!==fields.confirmation)return {ok:false,error:'PASSWORD_MISMATCH'};
 return {ok:true,fields:{identifier,password:fields.password,confirmation:fields.confirmation}};
}
