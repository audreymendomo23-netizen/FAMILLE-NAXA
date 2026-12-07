// Domain policy candidate. All actor, scope, due, destination and version data
// must come from authenticated server storage; never accept these as client claims.
const providers=new Set(['orange_money','mtn_momo']);
const purposes=new Set(['subscription','rent']);
const identifier=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const money=v=>Number.isSafeInteger(v)&&v>0;
function validScope(s){return s&&purposes.has(s.purpose)&&identifier(s.receiverId)&&(s.purpose==='subscription'?s.receiverType==='naxa':s.receiverType==='landlord')}
function sameScope(a,b){return validScope(a)&&validScope(b)&&a.purpose===b.purpose&&a.receiverType===b.receiverType&&a.receiverId===b.receiverId}
export function normalizeCollectionDestination({actor,scope,input}){
 if(!validScope(scope)||!actor||actor.reauthenticated!==true||!Array.isArray(actor.authorizedScopes)||!actor.authorizedScopes.some(s=>sameScope(s,scope)))throw Error('COLLECTION_FORBIDDEN');
 if(!input||!providers.has(input.provider)||!['merchant','wallet'].includes(input.mode)||typeof input.beneficiary!=='string'||!input.beneficiary.trim()||input.beneficiary.trim().length>150||typeof input.phone!=='string'||! /^(?:\+?237)?6\d{8}$/.test(input.phone))throw Error('INVALID_DESTINATION');
 if(input.mode==='merchant'&&!/^\d{6}$/.test(input.merchantCode??''))throw Error('INVALID_MERCHANT');
 if(input.mode==='wallet'&&input.merchantCode)throw Error('INVALID_WALLET');
 return Object.freeze({...scope,provider:input.provider,mode:input.mode,beneficiary:input.beneficiary.trim(),phone:input.phone.slice(-9),merchantCode:input.mode==='merchant'?input.merchantCode:null,state:'pending_verification',enabled:false});
}
export function snapshotCollection({scope,destination,amountFcfa}){
 if(!sameScope(scope,destination)||!identifier(destination.id)||!Number.isSafeInteger(destination.version)||destination.version<1||destination.state!=='verified'||destination.enabled!==true||!providers.has(destination.provider)||!money(amountFcfa))throw Error('COLLECTION_UNAVAILABLE');
 if(!['wallet','merchant'].includes(destination.mode)||!/^6\d{8}$/.test(destination.phone??'')||typeof destination.beneficiary!=='string'||!destination.beneficiary.trim()||(destination.mode==='merchant'&&!/^\d{6}$/.test(destination.merchantCode??'')))throw Error('INVALID_DESTINATION');
 return Object.freeze({...scope,destinationId:destination.id,destinationVersion:destination.version,provider:destination.provider,mode:destination.mode,beneficiary:destination.beneficiary,phone:destination.phone,merchantCode:destination.merchantCode??null,amountFcfa,currency:'XAF'});
}
export function prepareRentCollection({tenant,due,destination,amountFcfa}){
 if(!tenant||!due||!identifier(due.id)||!identifier(due.leaseId)||!identifier(due.landlordId)||!identifier(tenant.id)||!Array.isArray(tenant.activeLeaseIds)||!tenant.activeLeaseIds.includes(due.leaseId)||!money(due.balanceFcfa)||!money(amountFcfa)||amountFcfa>due.balanceFcfa||(due.allowPartial!==true&&amountFcfa!==due.balanceFcfa))throw Error('RENT_NOT_PAYABLE');
 const snapshot=snapshotCollection({scope:{purpose:'rent',receiverType:'landlord',receiverId:due.landlordId},destination,amountFcfa});
 return Object.freeze({...snapshot,dueId:due.id,leaseId:due.leaseId,tenantId:tenant.id,status:'pending',paymentConfirmed:false});
}
