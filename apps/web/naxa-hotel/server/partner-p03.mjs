import {receivePartner} from '../../../../packages/core-web/src/operations/duo-partner-intake.mjs';
import {prepareFolioCharge} from '../src/folio-policy.mjs';
import {servicePartnerUpdate} from '../src/service-partner-update.mjs';
const deny=reason=>({status:'rejected',reason});
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===[...ks].sort().join(',');
// Record validated proposals in a private journal. A production transaction worker must
// revalidate and apply them to the authoritative folio/handoff before any client ACK.
export function decideHotelPartner(event,context,now){
 if(event.targetApp!=='naxa-hotel')return deny('TARGET');
 const p=event.payload;
 if(event.sourceApp==='zipple'){
  if(!exact(p,['orderRef','stayId'])||context.stay?.id!==p.stayId||context.order?.orderRef!==p.orderRef||context.stay?.organizationId!==event.organizationId||context.stay?.siteId!==event.siteId)return deny('ORDER_SCOPE');
  const candidate=prepareFolioCharge(context);
  if(candidate.status!=='ready_for_server_transaction')return candidate;
  return {status:'ready_for_integration_record',reference:candidate.orderRef,kind:'folio_proposal',candidate};
 }
 if(event.sourceApp==='naxa-services'){
  if(!exact(p,['requestRef','providerId','offerId','type','expectedVersion','evidenceRef'])||context.handoff?.organizationId!==event.organizationId||context.handoff?.siteId!==event.siteId)return deny('HANDOFF_SCOPE');
  const candidate=servicePartnerUpdate({handoff:context.handoff,event:{...p,id:event.id,sourceApp:event.sourceApp,organizationId:event.organizationId,siteId:event.siteId,occurredAt:event.occurredAt},grant:{...context.grant,transportVerified:true},now});
  if(candidate.status!=='ready_for_atomic_partner_update')return candidate;
  return {status:'ready_for_integration_record',reference:candidate.handoffId+':'+candidate.expectedVersion,kind:'service_proposal',candidate};
 }
 return deny('SOURCE');
}
export const receiveHotelPartner=options=>receivePartner({...options,decide:decideHotelPartner});
