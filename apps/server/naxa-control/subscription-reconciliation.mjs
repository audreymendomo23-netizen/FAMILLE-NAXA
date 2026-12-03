// B4/B6 candidate. Trusted product-adapter inputs only; no payment API or entitlement writes.
import {quoteAmbassador,BA_RENEWAL_POLICY} from './ba-pricing.mjs';
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(v);
function instant(v){if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v))throw Error('INVALID_INSTANT');const t=Date.parse(v);if(!Number.isFinite(t)||new Date(t).toISOString()!==v)throw Error('INVALID_INSTANT');return t}
const amount=v=>Number.isSafeInteger(v)&&v>0;
export function reconcileSubscription({intent,matches,entitlement=null,kycValid,held,priorPaidActivationAt=null,priorPaidUntil=null,ambassador=null,now}){
 const clock=instant(now);
 if(!intent||![intent.product,intent.accountId,intent.intentId,intent.planId].every(id)||!amount(intent.expectedFcfa)||!['pending','submitted','matched','rejected','expired','cancelled'].includes(intent.status)||!Array.isArray(matches)||typeof kycValid!=='boolean'||typeof held!=='boolean')throw Error('INVALID_INPUT');
 const first=priorPaidActivationAt===null?null:instant(priorPaidActivationAt);
 const priorEnd=priorPaidUntil===null?null:instant(priorPaidUntil);
 if((first!==null&&first>clock)||(priorEnd!==null&&(first===null||priorEnd<first)))throw Error('INVALID_HISTORY');
 const out=(state,extra={})=>Object.freeze({state,activationEffective:false,commission:null,...extra});
 if(intent.status==='cancelled'||intent.status==='rejected')return out('closed_intent');
 const confirmed=matches.filter(m=>m?.status==='confirmed');
 if(confirmed.length>1)return out('ambiguous_payment');
 if(!confirmed.length)return out('payment_unconfirmed');
 const m=confirmed[0];
 if(![m.provider,m.reference,m.intentId].every(id)||m.intentId!==intent.intentId||!amount(m.amountFcfa)||typeof m.verifiedAt!=='string'||typeof m.occurredAt!=='string')return out('invalid_proof');
 let paidAt,verifiedAt;try{paidAt=instant(m.occurredAt);verifiedAt=instant(m.verifiedAt)}catch{return out('invalid_proof')}
 if(paidAt>verifiedAt||verifiedAt>clock||m.amountFcfa!==intent.expectedFcfa)return out('payment_mismatch');
 if(intent.status!=='matched')return out('reconciliation_pending');
 const paymentKey=JSON.stringify([m.provider,m.reference]);
 if(held||!kycValid)return out('payment_confirmed_held',{paymentKey});
 if(!entitlement)return out('paid_pending_activation',{paymentKey});
 if(entitlement.intentId!==intent.intentId||entitlement.product!==intent.product||entitlement.accountId!==intent.accountId||entitlement.planId!==intent.planId||entitlement.paymentKey!==paymentKey||entitlement.status!=='confirmed'||!id(entitlement.eventId))return out('entitlement_mismatch',{paymentKey});
 let applied,until;try{applied=instant(entitlement.appliedAt);until=instant(entitlement.paidUntil)}catch{return out('entitlement_mismatch',{paymentKey})}
 if(applied<verifiedAt||applied>clock||until<=applied||(first!==null&&applied<first)||(priorEnd!==null&&until<=priorEnd))return out('entitlement_mismatch',{paymentKey});
 const renewal=first!==null;
 const reactivated=renewal&&priorEnd!==null&&applied>=priorEnd;
 let commission=null,commissionIssue=null;
 if(ambassador!==null){
  if(!renewal||!id(ambassador.id)||ambassador.eligibleAtPayment!==true)commissionIssue='BA_INELIGIBLE';
  else try{if(ambassador.rule?.version!==BA_RENEWAL_POLICY.version)throw Error('MISSING_FROZEN_QUOTE');if(!intent.baTier||intent.baTier!==ambassador.tier)throw Error('BA_TIER_MISMATCH');const quote=quoteAmbassador({baseFcfa:ambassador.baseFcfa,tier:intent.baTier,rule:ambassador.rule,rounding:ambassador.rounding});if(quote.payableFcfa!==m.amountFcfa)throw Error('PRICE_MISMATCH');commission=Object.freeze({key:JSON.stringify(['ba-renewal-v1',paymentKey]),ambassadorId:ambassador.id,paymentKey,...quote});}catch{commissionIssue='BA_QUOTE_REVIEW_REQUIRED'}
 }
 return out(renewal?'renewal_confirmed':'first_activation_effective',{activationEffective:!renewal,reactivated,paymentKey,firstPaidActivationAt:renewal?priorPaidActivationAt:entitlement.appliedAt,paidUntil:entitlement.paidUntil,commission,commissionIssue,eventKey:JSON.stringify([intent.product,intent.accountId,renewal?'renewal':'first_activation',renewal?paymentKey:'first'])});
}
