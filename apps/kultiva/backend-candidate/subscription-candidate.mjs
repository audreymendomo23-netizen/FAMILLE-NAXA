// Isolated server candidate; account, catalog, payment proof must originate from trusted services.
// Donor reused unchanged. Never writes an entitlement or dials USSD.
import {reconcileSubscription} from './donor/subscription-reconciliation.mjs';
const key=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(v);
const blocked=state=>({state,product:'agricolte',paymentConfirmed:false,accessGranted:false,ussdEnabled:false,candidateEligible:false});
const eligible=a=>a?.product==='agricolte'&&key(a.accountId)&&a.active===true&&a.kycValid===true&&a.held===false;
const registered=c=>c?.product==='agricolte'&&c.registered===true&&c.approved===true&&Array.isArray(c.plans);
export function prepareSubscription({account,request,catalog,destination,now}){
 if(!eligible(account))return blocked('ACCOUNT_NOT_ELIGIBLE');
 if(!registered(catalog))return blocked('PRODUCT_NOT_REGISTERED');
 if(!request||!['access','premium'].includes(request.tier)||!['monthly','annual'].includes(request.period)||!['mtn_momo','orange_money'].includes(request.provider)||!key(request.intentId))return blocked('INVALID_REQUEST');
 const plans=catalog.plans.filter(p=>p.tier===request.tier&&p.period===request.period&&p.active===true);
 if(plans.length!==1||!key(plans[0].id)||!Number.isSafeInteger(plans[0].amountFcfa)||plans[0].amountFcfa<=0||plans[0].currency!=='XAF')return blocked('PRICE_NOT_APPROVED');
 if(destination?.enabled!==true||destination.product!=='agricolte'||destination.provider!==request.provider||!key(destination.id))return blocked('DESTINATION_UNAVAILABLE');
 if(typeof now!=='string'||!Number.isFinite(Date.parse(now))||new Date(now).toISOString()!==now)return blocked('INVALID_CLOCK');
 return {...blocked('READY_FOR_CENTRAL_REGISTRATION'),intent:{product:'agricolte',accountId:account.accountId,intentId:request.intentId,planId:plans[0].id,expectedFcfa:plans[0].amountFcfa,status:'pending'},tier:request.tier,period:request.period,provider:request.provider,destinationId:destination.id,currency:'XAF',requestedAt:now};
}
export function reconcileAgricolteCandidate(input,account,catalog){
 if(!eligible(account)||!registered(catalog))return blocked('CENTRAL_REGISTRATION_REQUIRED');
 const intent=input?.intent;if(!intent||intent.product!=='agricolte'||intent.accountId!==account.accountId)return blocked('ACCOUNT_MISMATCH');
 if(catalog.plans.filter(x=>x.id===intent.planId&&x.currency==='XAF'&&x.active===true&&x.amountFcfa===intent.expectedFcfa).length!==1)return blocked('PLAN_MISMATCH');
 let r;try{r=reconcileSubscription({...input,kycValid:account.kycValid,held:account.held,ambassador:null})}catch{return blocked('INVALID_CENTRAL_PROOF')}
 const candidateEligible=['first_activation_effective','renewal_confirmed'].includes(r.state)&&typeof r.paidUntil==='string'&&Date.parse(r.paidUntil)>Date.parse(input.now);
 return {...blocked(r.state),candidateEligible,paidUntil:candidateEligible?r.paidUntil:null,requiresCentralActivation:true};
}
