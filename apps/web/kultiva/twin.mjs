// JOBLY Career OS adaptation: projection only; one source of truth; no autonomous action.
import {farmSummary} from './farm.mjs';
import {marketState,lotAvailability,deliveredAmount,deliveredQuantity,lotHeld} from './market.mjs';
// Only count journal evidence, not verified real-world activity. Never combine unlike units or measured and estimated quantities.
export function crossWaveSummary(state,farmId){
 const links=(state.crossWaveLinks??[]).filter(x=>x.farmId===farmId),counts=Object.fromEntries(['transportProof','batchEvidence','environmentMeasure','financeReview','studyEvidence','coachReview','labReview'].map(k=>[k,links.filter(x=>x.kind===k).length]));
 const environment=[];for(const [metric,unit] of [['water','ml'],['energy','Wh'],['waste','g'],['fuel','ml']])for(const source of ['measured_declared','estimated']){
  const rows=links.filter(x=>x.kind==='environmentMeasure'&&x.metric===metric&&x.unit===unit&&x.source===source);
  if(rows.length)environment.push({metric,unit,source,count:rows.length,declaredTotal:rows.reduce((n,x)=>n+BigInt(x.quantity),0n).toString()});
 }
 return {counts,environment,verified:false};
}
export function farmTwin(state,farmId){
 const farm=state.farms.find(x=>x.id===farmId);if(!farm)return null;
 const base=farmSummary(state,farmId);const {orders}=marketState(state);
 const scoped=orders.filter(x=>x.farmId===farmId);
 const available=state.events.filter(x=>x.farmId===farmId&&x.type==='harvest').map(x=>lotAvailability(state,farmId,x.id)).filter(Boolean).reduce((n,x)=>n+BigInt(x.availableG),0n);
 const reserved=scoped.filter(x=>['reserved','partial'].includes(x.state));
 // Match Android: include partial deliveries and delivered portions of cancelled remainders.
 const delivered=scoped.filter(x=>deliveredQuantity(x)>0);
 const deliveredValue=scoped.reduce((n,x)=>n+BigInt(deliveredAmount(x)),0n);
 const blocked=reserved.filter(x=>lotHeld(state,farmId,x.lotId));
 const next=blocked.length?'Examiner les commandes bloquées par un rappel':!base.plots?'Créer une parcelle':!base.activeCycles&&!base.harvestG?'Ouvrir un cycle':reserved.length?'Préparer la livraison réservée':available>0n?'Préparer une offre de récolte':'Mettre à jour le journal agricole';
 return {sourceOfTruth:'local_agricultural_journal',farmId,...base,unallocatedHarvestG:available.toString(),reservedOrders:reserved.length,blockedReservedOrders:blocked.length,deliveredOrders:delivered.length,deliveredValueXaf:deliveredValue.toString(),verifiedRevenueXaf:null,forecast:null,crossWave:crossWaveSummary(state,farmId),advice:{next,requiresHumanDecision:true,autonomousExternalAction:false},unavailable:['paiements vérifiés','prévisions satellite','diagnostic IA']};
}
