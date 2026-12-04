// Display/transport validation only; authorization and quote settlement remain server-side.
export function billingAmount(plan,units,cadence="monthly"){
 if(!Number.isSafeInteger(units)||units<0||!["legacy","access","premium"].includes(plan)||!["monthly","annual"].includes(cadence))return null;
 const base=plan==="legacy"?units*1000:(Math.min(units,5)*500+Math.min(Math.max(units-5,0),15)*400+Math.min(Math.max(units-20,0),30)*300+Math.max(units-50,0)*250)*(plan==="premium"?2:1);
 const result=base*(cadence==="annual"?10:1);return Number.isSafeInteger(result)?result:null;
}
export function billingVersion(plan){return plan==="legacy"?"legacy-v1":["access","premium"].includes(plan)?"marginal-v1":null}
