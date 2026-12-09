import {hotelLicence} from './licence-pricing.mjs';
// Hôtel §24.1–6: opening inventory and negotiated quote; reuses hotelLicence.
export function hotelCycleCore({contract,cycle,rooms,points,actor,acceptedQuote,previous}={},calculate){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!contract||!id(contract.id)||!id(contract.organizationId)||!Array.isArray(contract.siteIds)||!contract.siteIds.length||!contract.siteIds.every(id)||new Set(contract.siteIds).size!==contract.siteIds.length||contract.status!=='active'||!cycle||!id(cycle.id)||cycle.contractId!==contract.id||cycle.period!=='monthly'||!Number.isSafeInteger(cycle.start)||!Number.isSafeInteger(cycle.end)||cycle.start<0||cycle.end<=cycle.start||cycle.snapshotAt!==cycle.start||cycle.inventoryComplete!==true||!actor||actor.organizationId!==contract.organizationId||actor.role!=='billing_admin'||!id(actor.id)||!Array.isArray(rooms)||!Array.isArray(points)||typeof calculate!=='function')return fail('INVALID_CYCLE');
 if(previous){if(previous.contractId!==contract.id||previous.cycleId!==cycle.id||previous.start!==cycle.start||previous.end!==cycle.end||previous.status!=='frozen'||!Number.isSafeInteger(previous.amountXaf)||previous.amountXaf<0)return fail('INVALID_FROZEN_SNAPSHOT');return {...previous,replayed:true}}
 const scope=x=>x&&x.organizationId===contract.organizationId&&contract.siteIds.includes(x.siteId)&&x.asOf===cycle.start;
 const seen=new Set();let count=0;
 for(const r of rooms){if(!scope(r)||!id(r.id)||seen.has(r.id)||!['active','temporary_out_of_service','archived','permanently_removed'].includes(r.state)||typeof r.managed!=='boolean')return fail('INVALID_ROOM_SNAPSHOT');seen.add(r.id);if(r.managed&&['active','temporary_out_of_service'].includes(r.state))count++}
 const pids=new Set();let restaurant=false;
 for(const p of points){if(!scope(p)||!id(p.id)||pids.has(p.id)||typeof p.active!=='boolean'||!['zipple','hotel'].includes(p.sourceApp)||typeof p.menu!=='boolean'||typeof p.orders!=='boolean'||typeof p.cashRegister!=='boolean')return fail('INVALID_POINT_SNAPSHOT');pids.add(p.id);if(p.active&&p.sourceApp==='zipple'&&p.menu&&p.orders&&p.cashRegister)restaurant=true}
 if(count<1)return fail('NO_BILLABLE_ROOM');
 const price=calculate({rooms:count,restaurant,hotelCount:contract.siteIds.length});
 let amount=price.monthly,quoteRef=null;
 if(price.status==='negotiated_quote_required'){if(!acceptedQuote||acceptedQuote.contractId!==contract.id||acceptedQuote.cycleId!==cycle.id||acceptedQuote.status!=='accepted'||acceptedQuote.period!=='monthly'||!id(acceptedQuote.id)||!Number.isSafeInteger(acceptedQuote.amountXaf)||acceptedQuote.amountXaf<=0)return fail('NEGOTIATED_QUOTE_REQUIRED');amount=acceptedQuote.amountXaf;quoteRef=acceptedQuote.id}
 if(!Number.isSafeInteger(amount)||amount<=0)return fail('INVALID_PRICE');
 return {status:'ready_to_freeze_server_snapshot',contractId:contract.id,cycleId:cycle.id,start:cycle.start,end:cycle.end,rooms:count,restaurant,hotelCount:contract.siteIds.length,amountXaf:amount,quoteRef,period:'monthly',currency:'XAF',retroactiveAdjustment:false,actorId:actor.id};
}
export const prepareHotelCycle=input=>hotelCycleCore(input,hotelLicence);
