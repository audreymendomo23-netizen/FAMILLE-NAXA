// Candidate policy for delegated GrillaD staff provisioning. Not an Auth issuer.
const plans={grillad_access_month:'access',grillad_access_year:'access',grillad_premium_month:'premium',grillad_premium_year:'premium'};
const types={access:['manager','seller'],premium:['network_manager','site_manager','seller','cashier','preparer']};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function employeeTypes(plan){return Object.hasOwn(plans,plan)?[...types[plans[plan]]]:[]}
export function validateDelegation(input,authority){
 // authority must come exclusively from verified server session and fresh DB entitlement.
 if(!authority||authority.role!=='owner'||authority.active!==true||!uuid.test(authority.actor??'')||!uuid.test(authority.org??''))throw Error('DELEGATION_DENIED');
 if(!input||Object.keys(input).sort().join(',')!=='event,name,phone,role,sites')throw Error('INVALID_EMPLOYEE');
 if(!uuid.test(input.event??'')||typeof input.name!=='string'||input.name.trim().length<2||input.name.trim().length>100||typeof input.phone!=='string'||!/^\\+237[0-9]{9}$/.test(input.phone))throw Error('INVALID_EMPLOYEE');
 if(!employeeTypes(authority.plan).includes(input.role))throw Error('ROLE_NOT_ENTITLED');
 if(!Array.isArray(input.sites)||!input.sites.length||new Set(input.sites).size!==input.sites.length||input.sites.some(s=>!uuid.test(s)||!authority.sites?.includes(s)))throw Error('SITE_DENIED');
 if(plans[authority.plan]==='access'&&input.sites.length!==1)throw Error('SITE_DENIED');
 return {event:input.event,actor:authority.actor,org:authority.org,name:input.name.trim(),phone:input.phone,role:input.role,sites:[...input.sites].sort()};
}
// No issuance without the exact centrally authorized provider and capability.
export async function delegateEmployee(input,authority,provider){
 const command=validateDelegation(input,authority);
 if(!provider||typeof provider.ready!=='function'||typeof provider.issue!=='function'||await provider.ready()!==true)throw Error('DELEGATION_NOT_CONFIGURED');
 const receipt=await provider.issue(command);
 if(!receipt||receipt.event!==command.event||receipt.org!==command.org||receipt.role!==command.role||!uuid.test(receipt.user??'')||!['activation_pending','active'].includes(receipt.status))throw Error('DELEGATION_REVIEW_REQUIRED');
 return receipt;
}
