// CDC maître §§10.4,23.3,47.4 (V3.0.3 parent decision). Pure local candidate.
// Inputs must come from a verified server session. Not authentication or an RLS policy.
const free=new Set(['balance','receipt','payment','attendance','gate_events','pickup','safety_alerts','convocations','sanctions','grades','report_cards','homework','timetable','school_record','messages','library','community','book_exchange','academic_rank','bus','canteen','appointments','teacher_status','lesson_capsules','portfolio','transfer_request']);
const paid=new Set(['family_ai','weekly_summary','advanced_analytics','recommended_revision','consolidated_calendar','calendar_conflicts','resource_recommendations','comparative_history','meeting_preparation']);
export function parentAccess(context,resource,child,now=Date.now()) {
 if(!context||!child||typeof child.id!=='string'||typeof child.schoolId!=='string')return false;
 // Matricule alone never exposes personal data; generic payment entry only.
 if(context.level===1)return resource==='payment_entry';
 if(context.level!==2||context.appId!=='campus237'||context.status!=='active'||!Number.isFinite(now)||!Number.isFinite(context.expiresAt)||context.expiresAt<=now||!Array.isArray(context.grants))return false;
 const grant=context.grants.find(g=>g&&g.childId===child.id&&g.schoolId===child.schoolId&&g.active===true&&Array.isArray(g.permissions)&&g.permissions.includes(resource));
 if(!grant)return false;
 if(free.has(resource))return true;
 if(paid.has(resource))return context.subscriptionActive===true;
 return false;
}
export function nextParentFailure(count) {
 if(!Number.isInteger(count)||count<0)throw new TypeError('INVALID_FAILURE_COUNT');
 const failures=Math.min(count+1,5);
 return {failures,blocked:failures>=5,alert:count===4};
}
