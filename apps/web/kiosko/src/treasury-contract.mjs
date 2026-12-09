// Candidate transport contract for the private KIOSKO RPC. Never activates a network endpoint.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const safe=v=>Number.isSafeInteger(v)&&v>=0;
export function treasuryCommand(scope,command){
 if(scope?.appCode!=='kiosko'||![scope.orgId,scope.appId,scope.siteId,scope.userId,command?.eventId].every(uuid)||!safe(command.amount)||!safe(command.version)||command.version===Number.MAX_SAFE_INTEGER)throw Error('INVALID_COMMAND');
 const {kind,network,amount,version,eventId}=command;
 if(!['open','close','deposit','withdrawal','supply'].includes(kind))throw Error('INVALID_KIND');
 if(['open','close'].includes(kind)?network!==null||kind==='open'&&amount!==0:!['OM','MTN'].includes(network)||amount===0)throw Error('INVALID_OPERATION');
 return Object.freeze({p_org:scope.orgId,p_app:scope.appId,p_site:scope.siteId,p_event:eventId,p_kind:kind,p_network:network,p_amount:amount,p_version:version});
}
export function validateTreasuryReceipt(scope,p,r){
 if(!r||r.org_id!==p.p_org||r.app_id!==p.p_app||r.site_id!==p.p_site||r.event_id!==p.p_event||r.actor!==scope.userId||r.kind!==p.p_kind||r.network!==p.p_network||r.amount!==p.p_amount||r.expected_version!==p.p_version||r.result_version!==p.p_version+1||r.status!=='recorded_unverified'||![r.cash_after,r.om_after,r.mtn_after].every(safe)||typeof r.shift_open!=='boolean')throw Error('RECEIPT_MISMATCH');
 if(p.p_kind==='close'?(r.shift_open||r.counted!==p.p_amount||r.variance!==p.p_amount-r.cash_after):(r.counted!==null||r.variance!==null||!r.shift_open))throw Error('RECEIPT_MISMATCH');
 return Object.freeze({...r});
}
export async function submitTreasury(scope,command,invoke){
 const p=treasuryCommand(scope,command);
 // The injected trusted gateway must use caller identity, not service-role bypass.
 if(typeof invoke!=='function')throw Error('GATEWAY_UNAVAILABLE');
 const receipt=await invoke('post_manual',p);
 return validateTreasuryReceipt(scope,p,receipt);
}
