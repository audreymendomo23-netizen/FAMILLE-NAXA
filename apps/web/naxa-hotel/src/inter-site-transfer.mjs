import {stockMovement} from '../../../../packages/core-web/src/inventory/duo-stock-movement.mjs';
// H13: expédition et réception distinctes, réemploi direct du moteur stock commun.
export function transferStockCore({transfer,source,destination,actor,event,seenIds}={},movement){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!transfer||!['id','organizationId','sourceSiteId','destinationSiteId','sku','unit','profile'].every(k=>id(transfer[k]))||transfer.sourceSiteId===transfer.destinationSiteId||!Number.isSafeInteger(transfer.version)||transfer.version<0||!Number.isSafeInteger(transfer.quantityMilli)||transfer.quantityMilli<=0||!actor||actor.appId!=='naxa-hotel'||actor.organizationId!==transfer.organizationId||!id(actor.id)||!['stock_manager','manager'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==transfer.version||!Array.isArray(seenIds)||seenIds.includes(event.id)||typeof movement!=='function')return fail('INVALID_CONTEXT');
 const match=(x,site)=>x&&x.appId==='naxa-hotel'&&x.organizationId===transfer.organizationId&&x.siteId===site&&x.sku===transfer.sku&&x.unit===transfer.unit&&x.profile===transfer.profile;
 let item,kind,to,delta;
 if(event.action==='dispatch'&&transfer.state==='approved'&&actor.siteId===transfer.sourceSiteId&&match(source,transfer.sourceSiteId)){item=source;kind='issue';delta=-transfer.quantityMilli;to='in_transit'}
 else if(event.action==='receive'&&transfer.state==='in_transit'&&actor.siteId===transfer.destinationSiteId&&match(destination,transfer.destinationSiteId)&&id(transfer.dispatchRef)&&event.dispatchRef===transfer.dispatchRef&&event.quantityReceivedMilli===transfer.quantityMilli){item=destination;kind='receipt';delta=transfer.quantityMilli;to='received'}
 else return fail('TRANSITION_DENIED');
 const change=movement({item,actor,event:{id:event.id,itemId:item.id,expectedVersion:event.itemVersion,kind,deltaMilli:delta,reason:'inter_site_transfer',reference:transfer.id},priorEventIds:seenIds});
 if(change.status!=='ready_for_server_transaction')return fail(change.reason||'STOCK_REVIEW');
 return {status:'ready_for_atomic_server_transaction',transferId:transfer.id,expectedVersion:transfer.version,from:transfer.state,to,stockChange:change,quantityInTransitMilli:to==='in_transit'?transfer.quantityMilli:0};
}

export const prepareInterSiteTransfer=input=>transferStockCore(input,stockMovement);
