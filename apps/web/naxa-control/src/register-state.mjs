// Invalid/unavailable projections must never be represented as an empty successful register.
export function requireRows(value){if(!Array.isArray(value))throw Error('INVALID_RESPONSE');return value}
export function kycProjection(policies,cases){
 requireRows(policies);requireRows(cases);
 if(!policies.every(p=>p&&typeof p.id==='string'&&Array.isArray(p.required_docs))||!cases.every(r=>r&&typeof r.id==='string'&&Array.isArray(r.missing_docs)&&Array.isArray(r.unchecked_docs)))throw Error('INVALID_RESPONSE');
 return {policies,cases};
}
export function activeSelection(apps,selected){
 const allowed=new Set(requireRows(apps).filter(a=>a?.status==='active').map(a=>a.id));
 return [...new Set(selected)].filter(id=>allowed.has(id));
}
