// Candidate transport contract for the private KIOSKO RPC. Never activates a network endpoint.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const reasons=['count_error','cash_missing','cash_surplus','unrecorded_operation','investigation_pending'];
export const varianceReasons=Object.freeze(reasons);
export const treasuryOperation=p=>Object.hasOwn(p,'p_reason')?'close_with_reason':'post_manual';
const safe=v=>Number.isSafeInteger(v)&&v>=0;
export function treasuryCommand(scope,command){
 if(scope?.appCode!=='kiosko'||![scope.orgId,scope.appId,scope.siteId,scope.userId,command?.eventId].every(uuid)||!safe(command.amount)||!safe(command.version)||command.version===Number.MAX_SAFE_INTEGER)throw Error('INVALID_COMMAND');
 const {kind,network,amount,version,eventId}=command;
 if(!['open','close','deposit','withdrawal','supply'].includes(kind))throw Error('INVALID_KIND');
 if(['open','close'].includes(kind)?network!==null||kind==='open'&&amount!==0:!['OM','MTN'].includes(network)||amount===0)throw Error('INVALID_OPERATION');
 if(command.varianceReason!=null){if(kind!=='close'||!reasons.includes(command.varianceReason))throw Error('INVALID_REASON');return Object.freeze({p_org:scope.orgId,p_app:scope.appId,p_site:scope.siteId,p_event:eventId,p_amount:amount,p_version:version,p_reason:command.varianceReason})}
 return Object.freeze({p_org:scope.orgId,p_app:scope.appId,p_site:scope.siteId,p_event:eventId,p_kind:kind,p_network:network,p_amount:amount,p_version:version});
}
export function validateTreasuryReceipt(scope,p,r){
 const withReason=Object.hasOwn(p,'p_reason'),kind=withReason?'close':p.p_kind,network=withReason?null:p.p_network;
 if(withReason?(r?.variance_reason!==p.p_reason||!Number.isSafeInteger(r.variance)||r.variance===0):r?.variance_reason!=null||kind==='close'&&r?.variance!==0)throw Error('RECEIPT_MISMATCH');
 if(!r||r.org_id!==p.p_org||r.app_id!==p.p_app||r.site_id!==p.p_site||r.event_id!==p.p_event||r.actor!==scope.userId||r.kind!==kind||r.network!==network||r.amount!==p.p_amount||r.expected_version!==p.p_version||r.result_version!==p.p_version+1||r.status!=='recorded_unverified'||![r.cash_after,r.om_after,r.mtn_after].every(safe)||typeof r.shift_open!=='boolean')throw Error('RECEIPT_MISMATCH');
 if(kind==='close'?(r.shift_open||r.counted!==p.p_amount||r.variance!==p.p_amount-r.cash_after):(r.counted!==null||r.variance!==null||!r.shift_open))throw Error('RECEIPT_MISMATCH');
 return Object.freeze({...r});
}
export async function submitTreasury(scope,command,invoke){
 const p=treasuryCommand(scope,command);
 // The injected trusted gateway must use caller identity, not service-role bypass.
 if(typeof invoke!=='function')throw Error('GATEWAY_UNAVAILABLE');
 const receipt=await invoke(treasuryOperation(p),p);
 return validateTreasuryReceipt(scope,p,receipt);
}
