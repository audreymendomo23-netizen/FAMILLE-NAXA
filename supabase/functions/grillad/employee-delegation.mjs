// Isolated GRILLAD policy. This module cannot issue credentials; the authorized central provider must do so.
const plans={grillad_access_month:'access',grillad_access_year:'access',grillad_premium_month:'premium',grillad_premium_year:'premium'};
const types={access:['manager','seller'],premium:['network_manager','site_manager','seller','cashier','preparer']};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const phone=/^[+][1-9][0-9]{7,14}$/;
const login=/^GR-[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
export function employeeTypes(plan){return Object.hasOwn(plans,plan)?[...types[plans[plan]]]:[]}
export function validateDelegation(input,authority){
 // Authority comes only from the authenticated, fresh database scope; never from the client.
 if(!authority||authority.role!=='owner'||authority.active!==true||!uuid.test(authority.actor??'')||!uuid.test(authority.org??'')||!Array.isArray(authority.sites)||authority.sites.some(s=>!uuid.test(s)))throw Error('DELEGATION_DENIED');
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='event,name,phone,role,sites')throw Error('INVALID_EMPLOYEE');
 if(!uuid.test(input.event??'')||typeof input.name!=='string'||input.name.trim().length<2||input.name.trim().length>100||/[\x00-\x1f\x7f]/.test(input.name)||typeof input.phone!=='string'||!phone.test(input.phone))throw Error('INVALID_EMPLOYEE');
 if(!employeeTypes(authority.plan).includes(input.role))throw Error('ROLE_NOT_ENTITLED');
 if(!Array.isArray(input.sites)||!input.sites.length||new Set(input.sites.map(s=>typeof s==='string'?s.toLowerCase():s)).size!==input.sites.length||input.sites.some(s=>!uuid.test(s)||!authority.sites.includes(s)))throw Error('SITE_DENIED');
 if(plans[authority.plan]==='access'&&input.sites.length!==1)throw Error('SITE_DENIED');
 return {event:input.event,actor:authority.actor,org:authority.org,name:input.name.trim(),phone:input.phone,role:input.role,sites:[...input.sites].sort()};
}
export async function delegateEmployee(input,authority,provider,context){
 const command=validateDelegation(input,authority);
 if(!provider||typeof provider.ready!=='function'||typeof provider.issue!=='function'||await provider.ready()!==true)throw Error('DELEGATION_NOT_CONFIGURED');
 // The provider MUST recheck authority, reserve this exact event durably, and issue through Identity V2.
 // This module never retries an uncertain privileged operation.
 const receipt=await provider.issue(command,context);
 if(!receipt||receipt.event!==command.event||receipt.org!==command.org||receipt.role!==command.role||!uuid.test(receipt.user??'')||receipt.user.toLowerCase()===command.actor.toLowerCase()||!['activation_pending','active'].includes(receipt.status)||!Array.isArray(receipt.sites)||JSON.stringify([...receipt.sites].sort())!==JSON.stringify(command.sites))throw Error('DELEGATION_REVIEW_REQUIRED');
 const out={event:receipt.event,org:receipt.org,role:receipt.role,user:receipt.user,status:receipt.status,sites:command.sites};
 // Return only the one-time delivery fields, never arbitrary provider properties or tokens.
 if(receipt.delivery!=null){
  const d=receipt.delivery;
  if(receipt.status!=='activation_pending'||typeof d.identifier!=='string'||d.identifier.length>49||!login.test(d.identifier)||/^GR-[A-F0-9]{20}$/.test(d.identifier)||typeof d.code!=='string'||!/^[0-9]{6}$/.test(d.code))throw Error('DELEGATION_REVIEW_REQUIRED');
  out.delivery={identifier:d.identifier,code:d.code};
 }
 return out;
}
