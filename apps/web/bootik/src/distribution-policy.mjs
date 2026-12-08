// Candidate pure B2B business rules. Never grants access, writes stock, or confirms remote facts.
// Server must authenticate participants and enforce the existing relationship, scope, stock and credit transactions.
export function networkCompatibility({buyerApp,buyerProfile,buyerBarEnabled=false,sellerProfile,productFamily}){
 if(buyerApp==='ZIPPLE')return (buyerProfile==='snack_bar'||(buyerProfile==='restaurant'&&buyerBarEnabled===true))&&sellerProfile==='boissons_brasseries'&&productFamily==='beverages'?'requires_qualification':'denied';
 if(buyerApp!=='BOOTIK')return 'denied';
 if(buyerProfile==='depot_gaz')return sellerProfile==='gaz_energie'&&productFamily==='gas_cylinders'?'requires_qualification':'denied';
 return 'use_existing_compatibility_matrix';
}
// Linear demand estimate; historical sales and available stock must use the same product, unit, activity and site.
// Inbound quantities are included only if confirmed and due within lead time. No result when source is stale.
export function replenishmentForecast({available,sold,historyDays,leadDays,safetyStock,targetStock,confirmedInbound=0,asOfMs,nowMs,maxAgeMs}){
 const n=[available,sold,historyDays,leadDays,safetyStock,targetStock,confirmedInbound,asOfMs,nowMs,maxAgeMs];
 if(n.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0)||historyDays<=0||maxAgeMs<=0||asOfMs>nowMs||nowMs-asOfMs>maxAgeMs||targetStock<safetyStock)return {status:'insufficient_data'};
 const dailyDemand=sold/historyDays,daysToStockout=dailyDemand>0?available/dailyDemand:null;
 const projectedBeforeReceipt=available-dailyDemand*leadDays;
 const projectedAfterInbound=projectedBeforeReceipt+confirmedInbound;
 const suggested=Math.max(0,targetStock-projectedAfterInbound);
 if([dailyDemand,projectedBeforeReceipt,projectedAfterInbound,suggested,...(daysToStockout===null?[]:[daysToStockout])].some(v=>!Number.isFinite(v)))return {status:'insufficient_data'};
 return {status:'estimate',dailyDemand,daysToStockout,atRisk:available===0||projectedBeforeReceipt<=safetyStock,suggestedQuantity:suggested,asOfMs,method:'linear_history',requiresHumanApproval:true};
}
export function canFirmOrder({supplierApprovedBy,supplierApprovedAt,termsChanged,buyerApprovedBy,buyerApprovedAt}){
 const actor=x=>typeof x==='string'&&x.trim().length>0,stamp=x=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
 return actor(supplierApprovedBy)&&stamp(supplierApprovedAt)&&typeof termsChanged==='boolean'&&(!termsChanged||(actor(buyerApprovedBy)&&stamp(buyerApprovedAt)&&buyerApprovedAt>=supplierApprovedAt));
}
