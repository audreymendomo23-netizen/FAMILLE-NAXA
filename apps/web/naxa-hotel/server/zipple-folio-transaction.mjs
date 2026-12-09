import {prepareFolioCharge} from '../src/folio-policy.mjs';
// ZIPPLE to Hotel, transaction adapter contract, commit and outbox together.
export async function zippleFolioCore({command,repository}={},prepare){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!command||!['id','orderRef','stayId','organizationId','siteId'].every(k=>id(command[k]))||!repository||typeof repository.transaction!=='function'||typeof prepare!=='function')return fail('TRANSACTION_REQUIRED');
 return repository.transaction(async tx=>{
  // Adapter must lock source reference and stay, revalidate integration grant and roll back on error.
  const context=await tx.loadVerifiedFolioContext(command);
  if(!context||context.integrationAuthorized!==true||context.stay?.id!==command.stayId||context.stay?.organizationId!==command.organizationId||context.stay?.siteId!==command.siteId||context.order?.orderRef!==command.orderRef)return fail('INTEGRATION_SCOPE');
  const prior=await tx.findCommittedOrder(command);
  if(prior){if(prior.stayId!==command.stayId||prior.orderRef!==command.orderRef||prior.organizationId!==command.organizationId||prior.siteId!==command.siteId||prior.amount!==context.order.amount)return fail('ORDER_REFERENCE_COLLISION');return {status:'committed',folioEntryId:prior.id,orderRef:command.orderRef,replayed:true};}
  const candidate=prepare(context);if(candidate.status!=='ready_for_server_transaction')return candidate;
  const saved=await tx.appendChargeAndOutbox({command,candidate});
  if(!saved||!id(saved.folioEntryId))throw Error('PERSISTENCE_ACK_REQUIRED');
  return {status:'committed',folioEntryId:saved.folioEntryId,orderRef:command.orderRef,replayed:false};
 });
}
export const executeZippleFolio=input=>zippleFolioCore(input,prepareFolioCharge);
