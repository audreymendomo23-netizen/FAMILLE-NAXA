import {admissionVisit} from './admission-visit.mjs';
// §41.6: proposal does not confirm a visit; parent acceptance returns to requested.
export function visitReschedule({visit,oldSlot,newSlot,actor,event,now}={}){
 const fail=reason=>({status:'rejected',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!visit||!['id','schoolId','parentId','slotId','level'].every(k=>id(visit[k]))||!Number.isSafeInteger(visit.version)||visit.version<0||!oldSlot||oldSlot.id!==visit.slotId||oldSlot.schoolId!==visit.schoolId||!newSlot||newSlot.schoolId!==visit.schoolId||newSlot.id===oldSlot.id||!id(newSlot.id)||!event||!id(event.id)||event.expectedVersion!==visit.version||!Number.isSafeInteger(now)||now<0||!actor||!id(actor.id))return fail('INVALID_SCOPE');
 // Reuse nominal request validation to check the new slot and its capacity.
 const check=admissionVisit({visit:{...visit,slotId:newSlot.id,state:'draft'},slot:newSlot,actor:{id:visit.parentId,role:'parent'},event:{id:event.id,expectedVersion:visit.version,action:'request'},now});
 if(check.status!=='ready_for_server_transaction')return fail('SLOT_UNAVAILABLE');
 const base={status:'ready_for_atomic_server_transaction',visitId:visit.id,schoolId:visit.schoolId,parentId:visit.parentId,expectedVersion:visit.version,eventId:event.id,oldSlotId:oldSlot.id,newSlotId:newSlot.id,admissionGuaranteed:false,notifyCurrentSchool:false,transferRequested:false};
 if(event.action==='propose'&&(['requested','reschedule_proposed'].includes(visit.state))&&newSlot.id!==visit.proposedSlotId&&actor.schoolId===visit.schoolId&&['admissions','director'].includes(actor.role)&&id(event.reasonRef))return {...base,to:'reschedule_proposed',reasonRef:event.reasonRef,confirmed:false};
 if(event.action==='accept'&&visit.state==='reschedule_proposed'&&actor.role==='parent'&&actor.id===visit.parentId&&visit.proposedSlotId===newSlot.id)return {...base,to:'requested',slotId:newSlot.id,confirmed:false};
 return fail('TRANSITION_DENIED');
}
