// §41.6: rendez-vous privé, capacité et rôles; aucune admission ou transfert automatique.
export function admissionVisit({visit,slot,actor,event,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!visit||!['id','schoolId','parentId','slotId','level'].every(k=>id(visit[k]))||!Number.isSafeInteger(visit.version)||visit.version<0||!slot||slot.id!==visit.slotId||slot.schoolId!==visit.schoolId||!Number.isSafeInteger(slot.start)||!Number.isSafeInteger(slot.end)||slot.end<=slot.start||!actor||!id(actor.id)||!event||!id(event.id)||event.expectedVersion!==visit.version||!Number.isSafeInteger(now)||now<0)return fail('INVALID_CONTEXT');
 const parent=actor.role==='parent'&&actor.id===visit.parentId,school=['admissions','director'].includes(actor.role)&&actor.schoolId===visit.schoolId;
 const available=slot.status==='published'&&Number.isSafeInteger(slot.capacity)&&Number.isSafeInteger(slot.confirmedCount)&&slot.confirmedCount>=0&&slot.capacity>slot.confirmedCount&&slot.start>now;
 const rules={request:['draft','requested',parent&&available],confirm:['requested','confirmed',school&&available],refuse:['requested','refused',school&&id(event.reasonRef)],cancel:['requested','cancelled',parent],cancel_confirmed:['confirmed','cancelled',parent],record_visit:['confirmed','visited',school&&now>=slot.start]};
 if(!Object.hasOwn(rules,event.action))return fail('INVALID_ACTION');
 const [from,to,allow]=rules[event.action];if(!allow||visit.state!==from)return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',visitId:visit.id,schoolId:visit.schoolId,parentId:visit.parentId,slotId:slot.id,actorId:actor.id,eventId:event.id,expectedVersion:visit.version,from,to,notifyCurrentSchool:false,admissionGuaranteed:false,transferRequested:false};
}
