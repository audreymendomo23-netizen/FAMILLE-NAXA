// Référentiel commercial approuvé le 03/12/2026. Objectifs, pas des ventes ou une paie.
export const SALES_POLICY=Object.freeze({
 version:'2026-12-03-v1',dailyQualifiedProspects:20,visitsRequiredMonth1:false,
 salesStaff:28,regionalManagers:4,supervisionTarget:7,
 solutions:Object.freeze([
 ['NAXA SERVICES',25,15000],['ZIPPLE',25,25000],['BOOTIK',25,20000],
 ['LOYABLE',25,20000],['NAXA+',5,50000],['GRILLAD',25,5000],['WIDEMEET',25,15000]
 ].map(([name,target,variable])=>Object.freeze({name,target,variable}))),
 variableThresholdPercent:30
});
export const salesTarget=SALES_POLICY.solutions.reduce((n,s)=>n+s.target,0);
export const variableTarget=SALES_POLICY.solutions.reduce((n,s)=>n+s.variable,0);
// Explicitly unknown if no canonical counts; cannot use CRM declarations as paid sales.
// Per-product progress; does not award commissions or determine a payroll entitlement.
export function evaluateConfirmedSales(counts){
 if(!counts||typeof counts!=='object'||Array.isArray(counts))return null;
 const keys=Object.keys(counts);
 if(keys.length!==SALES_POLICY.solutions.length||SALES_POLICY.solutions.some(s=>!Object.hasOwn(counts,s.name)||!Number.isSafeInteger(counts[s.name])||counts[s.name]<0))return null;
 const rows=SALES_POLICY.solutions.map(s=>({name:s.name,target:s.target,confirmed:counts[s.name],targetMet:counts[s.name]>=s.target,variableThresholdMet:BigInt(counts[s.name])*100n>=BigInt(s.target)*30n}));
 const total=rows.reduce((n,r)=>n+r.confirmed,0);
 if(!Number.isSafeInteger(total))return null;
 return {rows,total,allProductTargetsMet:rows.every(r=>r.targetMet)};
}
