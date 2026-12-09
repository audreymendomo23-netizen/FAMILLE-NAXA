import {hotelBriefing} from './hotel-briefing.mjs';
// Source-based FR/EN assistant using hotelBriefing; no LLM or voice service.
export function hotelAssistantCore({snapshot,actor,intent,lang,now,maxAgeMs}={},brief){
 const fail=reason=>({status:'unavailable',reason});
 const keys={arrivals:'arrivals',departures:'departures',cleaning:'priorityCleaning',maintenance:'openFaults',unpaid:'unpaidXaf'};
 if(typeof brief!=='function'||!['fr','en'].includes(lang)||!['free_rooms','occupancy','summary',...Object.keys(keys)].includes(intent)||!snapshot||typeof snapshot.ref!=='string'||!snapshot.ref.trim())return fail('INVALID_QUERY');
 const r=brief({snapshot,actor,now,maxAgeMs});if(!['prepared','stale'].includes(r.status))return r;
 const m=r.metrics;const value=intent==='summary'?m:intent==='free_rooms'?m.sellableRooms-m.occupiedRooms:intent==='occupancy'?r.occupancyPercent:m[keys[intent]];
 const labels=lang==='fr'?{free_rooms:'Chambres libres selon le dernier relevé',occupancy:'Taux d’occupation (%)',summary:'Résumé du site',arrivals:'Arrivées',departures:'Départs',cleaning:'Ménages prioritaires',maintenance:'Pannes ouvertes',unpaid:'Impayés (FCFA)'}:{free_rooms:'Free rooms in latest snapshot',occupancy:'Occupancy rate (%)',summary:'Site summary',arrivals:'Arrivals',departures:'Departures',cleaning:'Priority cleaning',maintenance:'Open faults',unpaid:'Outstanding balance (XAF)'};
 return {status:'fact_based_answer',intent,label:labels[intent],value,asOf:r.asOf,sourceRef:snapshot.ref,stale:r.status==='stale',automaticDecision:false,externalTransmission:false,containsGuestDetails:false};
}
export const hotelAssistant=input=>hotelAssistantCore(input,hotelBriefing);
