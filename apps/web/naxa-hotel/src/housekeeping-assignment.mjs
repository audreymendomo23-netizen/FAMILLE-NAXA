// H5: priorité arrivée, capacité restante, revue gouvernante.
export function housekeepingAssignment({rooms,employees,actor,siteId,organizationId,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!id(siteId)||!id(organizationId)||!actor||actor.siteId!==siteId||actor.organizationId!==organizationId||!['governor','manager'].includes(actor.role)||!Array.isArray(rooms)||!Array.isArray(employees)||!Number.isSafeInteger(now)||now<0)return fail('INVALID_SCOPE');
 const scoped=x=>x&&x.siteId===siteId&&x.organizationId===organizationId;
 const seen=new Set(),team=new Map();
 for(const e of employees){if(!scoped(e)||!id(e.id)||team.has(e.id)||!Number.isSafeInteger(e.capacityMinutes)||e.capacityMinutes<0||!Number.isSafeInteger(e.assignedMinutes)||e.assignedMinutes<0||e.assignedMinutes>e.capacityMinutes||typeof e.onDuty!=='boolean')return fail('INVALID_TEAM');team.set(e.id,{...e,remaining:e.onDuty?e.capacityMinutes-e.assignedMinutes:0})}
 const queue=[];
 for(const r of rooms){if(!scoped(r)||!id(r.id)||seen.has(r.id)||!['vacant_dirty','vacant_clean','inspected','occupied','out_of_service','departure_due'].includes(r.state)||!Number.isSafeInteger(r.cleanMinutes)||r.cleanMinutes<=0||r.arrivalAt!=null&&(!Number.isSafeInteger(r.arrivalAt)||r.arrivalAt<0))return fail('INVALID_ROOM');seen.add(r.id);if(r.state==='vacant_dirty'&&r.assigned!==true)queue.push(r)}
 queue.sort((a,b)=>(a.arrivalAt??Infinity)-(b.arrivalAt??Infinity)||a.id.localeCompare(b.id));
 const assignments=[],unassigned=[];
 for(const r of queue){const e=[...team.values()].filter(t=>t.remaining>=r.cleanMinutes).sort((a,b)=>b.remaining-a.remaining||a.id.localeCompare(b.id))[0];if(!e){unassigned.push(r.id);continue}e.remaining-=r.cleanMinutes;assignments.push({roomId:r.id,employeeId:e.id,minutes:r.cleanMinutes,arrivalAt:r.arrivalAt??null})}
 return {status:'ready_for_governor_review',siteId,assignments,unassigned,cleaningConfirmed:false};
}
