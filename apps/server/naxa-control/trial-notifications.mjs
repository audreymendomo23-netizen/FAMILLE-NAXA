// Pure server-side policy candidate. Caller must supply canonical, authorized product facts.
// Not an entitlement writer, scheduler, database, delivery service or client-side authority.
const HOUR=3600000;
export const TRIAL_HOURS=72;
export const PREALERT_HOURS=48;
const canonicalId=(v)=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
function timestamp(v){
 if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v))throw new RangeError('INVALID_TIMESTAMP');
 const n=Date.parse(v);
 if(!Number.isFinite(n)||new Date(n).toISOString()!==v.replace(/Z$/,v.includes('.')?'Z':'.000Z'))throw new RangeError('INVALID_TIMESTAMP');
 return n;
}
const iso=n=>new Date(n).toISOString();
function requireId(v){if(!canonicalId(v))throw new RangeError('INVALID_ID');return v}
export function trialSnapshot({product,accountId,firstAccessValidatedAt,firstPaymentConfirmedAt=null,paidEntitlementConfirmedAt=null,kycValid,administrativeHold=false,now}){
 requireId(product);requireId(accountId);
 if(typeof kycValid!=='boolean'||typeof administrativeHold!=='boolean')throw new TypeError('INVALID_CANONICAL_STATE');
 const start=timestamp(firstAccessValidatedAt),clock=timestamp(now);
 if(start>clock)throw new RangeError('FUTURE_TRIAL_START');
 const paid=firstPaymentConfirmedAt===null?null:timestamp(firstPaymentConfirmedAt);
 const entitlement=paidEntitlementConfirmedAt===null?null:timestamp(paidEntitlementConfirmedAt);
 if((paid!==null&&paid>clock)||(entitlement!==null&&(paid===null||entitlement<paid||entitlement>clock||entitlement<start)))throw new RangeError('INVALID_PAYMENT_SEQUENCE');
 const deadline=start+TRIAL_HOURS*HOUR;
 const effective=kycValid&&!administrativeHold&&paid!==null&&entitlement!==null;
 const status=administrativeHold||!kycValid?'held':effective?'activation_effective':paid!==null?'paid_pending_activation':clock>=deadline?'trial_expired_unpaid':'trial_in_progress';
 const events=[];
 const emit=(type,occurredAt)=>events.push({type,product,accountId,occurredAt,eventId:JSON.stringify(['trial-v1',product,accountId,iso(start),type])});
 // These are candidates to reconcile with a persistent idempotent outbox.
 // No stale reminders: use only the current phase, suppress all payment reminders after confirmation.
 if(!administrativeHold&&kycValid){
   if(effective)emit('first_activation_effective',iso(entitlement));
   else if(paid!==null)emit('paid_pending_activation',iso(paid));
   else if(clock>=deadline)emit('first_payment_due',iso(deadline));
   else if(clock>=start+PREALERT_HOURS*HOUR)emit('first_payment_prealarm',iso(start+PREALERT_HOURS*HOUR));
   else emit('trial_access_validated',iso(start));
 }
 return Object.freeze({product,accountId,trialStartedAt:iso(start),firstPaymentDueAt:iso(deadline),status,activationEffective:effective,trialAccessWindowOpen:kycValid&&!administrativeHold&&clock<deadline,events:Object.freeze(events)});
}
// Audience tags are resolved server-side from an event's immutable origin/assignment,
// not a request body supplied by an agent. No unscoped broadcast.
const audiences=Object.freeze({
 trial_access_validated:['commercial:assigned','support:assigned','administrator:assigned'],
 first_payment_prealarm:['commercial:assigned','support:assigned','administrator:assigned'],
 first_payment_due:['commercial:assigned','support:assigned','administrator:assigned'],
 first_activation_effective:['commercial:assigned','support:assigned','administrator:responsible'],
 paid_pending_activation:['finance:responsible','administrator:responsible'],
 report_due:['commercial:owner','brand_ambassador:owner'],
 followup_due:['commercial:assigned','brand_ambassador:assigned'],
 objective_risk:['commercial:owner','brand_ambassador:owner'],
 kyc_submitted:['administrator:responsible'],
 kyc_complement_requested:['commercial:owner','support:owner','administrator:owner','brand_ambassador:owner'],
 kyc_decision:['commercial:owner','support:owner','administrator:owner','brand_ambassador:owner'],
 customer_dormant:['commercial:assigned'],
 customer_inactive:['commercial:assigned'],
 customer_reactivated:['commercial:assigned'],
 support_ticket_due:['support:responsible'],
 payment_reconciliation_required:['finance:responsible'],
 commission_review_required:['finance:responsible'],
 commission_updated:['brand_ambassador:owner'],
 ba_inactivity_warning:['brand_ambassador:owner'],
 ba_inactivity_locked:['administrator:responsible'],
 bi_threshold_crossed:['technical:responsible'],
 bi_data_quality_issue:['technical:responsible']
});
export function notificationCandidates(event,recipients){
 if(!event||!Object.hasOwn(audiences,event.type)||typeof event.eventId!=='string'||!event.eventId||event.eventId.length>1024)throw new RangeError('INVALID_EVENT');
 requireId(event.product);requireId(event.accountId);timestamp(event.occurredAt);
 if(!Array.isArray(recipients))throw new TypeError('INVALID_RECIPIENTS');
 const allowed=audiences[event.type],unique=new Map();
 for(const r of recipients){
   if(!r||r.active!==true||r.scopeAuthorized!==true||!allowed.includes(r.role+':'+r.relation))continue;
   // BI receives an aggregate subject token from a future trusted adapter only.
   if(event.type.startsWith('bi_')&&event.aggregate!==true)continue;
   requireId(r.userId);
   unique.set(r.userId,Object.freeze({key:JSON.stringify([event.eventId,r.userId]),recipientId:r.userId,type:event.type,product:event.product,subjectId:event.accountId,occurredAt:event.occurredAt}));
 }
 return Object.freeze([...unique.values()]);
}
