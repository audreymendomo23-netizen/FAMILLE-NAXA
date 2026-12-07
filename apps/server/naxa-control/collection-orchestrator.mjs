// Candidate orchestration. Adapters MUST authenticate actors, scope all reads,
// implement durable transactions and independently verify provider evidence.
import {normalizeCollectionDestination,prepareRentCollection} from './collection-destination-policy.mjs';
import {subscriptionUssd} from './subscription-ussd.mjs';
import {reconcileSubscription} from './subscription-reconciliation.mjs';
const products=new Set(['zipple','loyable','grillad','bootik','naxa-services']);
const validId=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const timestamp=v=>typeof v==='string'?Date.parse(v):NaN;
export async function proposeReceiver({store,session,scope,input,requestId}){
 if(!validId(requestId))throw Error('INVALID_REQUEST');
 const actor=await store.authorizeReceiverChange(session,scope);
 if(!validId(actor?.id))throw Error('COLLECTION_FORBIDDEN');
 const pending=normalizeCollectionDestination({actor,scope,input});
 // Store must allocate version atomically and bind request ID to actor and payload.
 return store.createPendingReceiver({actorId:actor.id,requestId,pending});
}
export async function prepareRentPayment({store,session,dueId,provider,amountFcfa,requestId}){
 if(!validId(dueId)||!validId(requestId)||!['orange_money','mtn_momo'].includes(provider))throw Error('INVALID_REQUEST');
 // Lock due and active receiver and reserve intent in one transaction.
 return store.withRentDue(session,dueId,async ({tenant,due,activeReceiver,saveIntent})=>{
  const destination=await activeReceiver(provider);
  if(destination?.provider!==provider)throw Error('COLLECTION_UNAVAILABLE');
  const snapshot=prepareRentCollection({tenant,due,destination,amountFcfa});
  return saveIntent({requestId,snapshot});
 });
}
export async function prepareSubscriptionPayment({store,session,product,planId,period,provider,requestId,now=Date.now()}){
 if(!products.has(product)||![planId,requestId].every(validId)||!['monthly','annual'].includes(period)||!['orange_money','mtn_momo'].includes(provider))throw Error('INVALID_REQUEST');
 // Native catalogue and account are authoritative; caller cannot submit a price.
 return store.withSubscriptionQuote(session,{product,planId,period,provider,requestId},async ({quote,destination,saveIntent})=>{
  if(quote.product!==product||quote.planId!==planId||quote.period!==period||quote.provider!==provider||destination?.purpose!=='subscription'||destination.receiverType!=='naxa')throw Error('QUOTE_SCOPE_MISMATCH');
  const launch=subscriptionUssd({quote,destination,now});
  const intent=await saveIntent({quote,destinationVersion:destination.version,requestId});
  return {intentId:intent.id,...launch};
 });
}
export function matchVerifiedCredit({intent,credit,now}){
 const clock=timestamp(now),paid=timestamp(credit?.occurredAt),verified=timestamp(credit?.verifiedAt);
 const out=reason=>({state:'manual_review',reason});
 if(!intent||!credit||!['pending','submitted','matched'].includes(intent.status)||credit.independentlyVerified!==true||credit.direction!=='merchant_credit'||credit.status!=='confirmed')return out('UNVERIFIED_CREDIT');
 if(![clock,paid,verified,timestamp(intent.createdAt),timestamp(intent.expiresAt)].every(Number.isFinite)||paid<timestamp(intent.createdAt)||paid>timestamp(intent.expiresAt)||paid>verified||verified>clock)return out('TIME_MISMATCH');
 if(!validId(credit.reference)||!validId(intent.reference)||!validId(intent.receiverId)||!validId(intent.destinationId)||!validId(intent.payerPhone)||!Number.isSafeInteger(intent.destinationVersion)||intent.destinationVersion<1||!Number.isSafeInteger(intent.amountFcfa)||intent.amountFcfa<=0||credit.currency!=='XAF'||intent.currency!=='XAF'||credit.amountFcfa!==intent.amountFcfa||credit.provider!==intent.provider||credit.reference!==intent.reference||credit.receiverId!==intent.receiverId||credit.destinationId!==intent.destinationId||credit.destinationVersion!==intent.destinationVersion||credit.payerPhone!==intent.payerPhone||credit.purpose!==intent.purpose)return out('CREDIT_MISMATCH');
 return {state:'verified_match',paymentKey:JSON.stringify([credit.provider,credit.reference])};
}
export async function processVerifiedCredit({store,adapters,session,intentId,evidenceId,now}){
 if(![intentId,evidenceId].every(validId))throw Error('INVALID_REQUEST');
 // Store verifies receiver access, independently retrieves credit, locks intent,
 // enforces global uniqueness and enqueues application atomically (outbox).
 const claim=await store.claimVerifiedCredit({session,intentId,evidenceId,now,match:matchVerifiedCredit});
 if(claim.state!=='verified_match')return claim;
 const {intent,paymentKey}=claim;
 if(intent.purpose==='subscription'){
  const before=reconcileSubscription({...claim.reconciliation,entitlement:null,now});
  if(before.state!=='paid_pending_activation')return before;
  if(before.paymentKey!==paymentKey)return {state:'manual_review',reason:'PAYMENT_KEY_MISMATCH'};
 }else if(intent.purpose!=='rent')return {state:'manual_review',reason:'UNKNOWN_PURPOSE'};
 const adapter=intent.purpose==='rent'?adapters.rent:products.has(intent.product)?adapters[intent.product]:null;
 if(!adapter)return {state:'paid_pending_activation',paymentKey};
 // Native adapter must implement idempotency by paymentKey and return canonical proof.
 let proof;try{proof=await adapter.applyConfirmedCredit({intent,paymentKey})}catch{return {state:'paid_pending_activation',paymentKey}};
 if(intent.purpose==='rent'){
  if(proof?.status!=='confirmed'||proof.paymentKey!==paymentKey||proof.dueId!==intent.dueId||proof.leaseId!==intent.leaseId||proof.amountFcfa!==intent.amountFcfa||!validId(proof.eventId))return {state:'paid_pending_activation',paymentKey};
  return store.finalizeRent({intent,paymentKey,proof});
 }
 const result=reconcileSubscription({...claim.reconciliation,entitlement:proof,now});
 if(!['first_activation_effective','renewal_confirmed'].includes(result.state))return result;
 return store.finalizeSubscription({intent,paymentKey,result});
}

export async function ingestReceiverSms({store,parseSms,deviceSession,messageId,provider,body,senderId}){
 if(!validId(messageId)||!['orange_money','mtn_momo'].includes(provider)||typeof body!=='string'||body.length<12||body.length>8000)throw Error('INVALID_SMS');
 const receiver=await store.authorizeReceiverDevice(deviceSession,provider);
 if(!validId(receiver?.id)||!validId(receiver?.receiverId)||receiver.active!==true)throw Error('RECEIVER_FORBIDDEN');
 // Existing NAXA+ parser supplied by the runtime; parsed SMS is not financial proof.
 const candidate=await parseSms(body,provider,senderId);
 if(!candidate||candidate.direction!=='merchant_credit'||candidate.success!==true)return {state:'ignored'};
 return store.saveSmsCandidate({deviceId:receiver.id,receiverId:receiver.receiverId,messageId,provider,candidate,status:'pending_independent_verification'});
}
