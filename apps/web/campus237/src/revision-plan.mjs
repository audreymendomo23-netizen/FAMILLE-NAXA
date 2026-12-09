import {parentAccess} from './parent-access.mjs';
import {knowledgeAccess} from './knowledge-access.mjs';
// Teacher-validated learning objectives and approved Knowledge sources.
export function revisionPlanCore({context,child,actor,objectives,resources,now}={},authorize,access){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 if(!child||!id(child.id)||!id(child.schoolId)||typeof authorize!=='function'||typeof access!=='function'||!Number.isSafeInteger(now)||now<0||!authorize(context,'recommended_revision',child,now)||!authorize(context,'resource_recommendations',child,now)||!authorize(context,'grades',child,now)||!actor||actor.id!==context.userId||actor.role!=='parent'||!Array.isArray(objectives)||!Array.isArray(resources))return fail('AUTHORIZATION_REQUIRED');
 const seen=new Set(),plan=[];
 for(const o of objectives){if(!o||!id(o.id)||seen.has(o.id)||o.schoolId!==child.schoolId||o.studentId!==child.id||o.status!=='teacher_validated'||!['practice','review','mastered'].includes(o.recommendation)||!id(o.sourceRef))return fail('OBJECTIVE_REVIEW');seen.add(o.id);if(o.recommendation==='mastered')continue;
 const items=resources.filter(r=>r&&Array.isArray(r.objectiveIds)&&r.objectiveIds.includes(o.id)&&r.ageAppropriateVerified===true&&access({resource:r,actor,action:'read',now}).status==='eligible_for_server_access').slice(0,3).map(r=>({resourceId:r.id,sourceRef:r.sourceRef}));
 plan.push({objectiveId:o.id,recommendation:o.recommendation,sourceRef:o.sourceRef,resources:items});}
 return {status:'advisory_revision_plan',plan,teacherReviewRequired:true,automaticGradeChange:false};
}
export const revisionPlan=input=>revisionPlanCore(input,parentAccess,knowledgeAccess);
