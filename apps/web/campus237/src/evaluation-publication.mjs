// CDC maître §§9.4–9.8, 47.1–2. Pure readiness gate, not an authorization endpoint.
// All scope/assignment/exception records must be loaded and verified server-side.
const id=x=>typeof x==='string'&&x.length>0&&x.trim()===x;
const fail=reason=>({status:'not_ready',reason});
export function prepareEvaluationPublication({evaluation,assignment,actorId,expectedStudents,results}={}){
 if(!evaluation||!['draft','review'].includes(evaluation.status)||!['schoolId','classId','subjectId','periodId','id'].every(k=>id(evaluation[k]))||!Number.isSafeInteger(evaluation.maximum)||evaluation.maximum<=0||!Number.isSafeInteger(evaluation.version)||evaluation.version<1)return fail('INVALID_EVALUATION');
 if(!id(actorId)||!assignment||assignment.active!==true||assignment.teacherId!==actorId||!['schoolId','classId','subjectId','periodId'].every(k=>assignment[k]===evaluation[k]))return fail('ASSIGNMENT_REQUIRED');
 if(!Array.isArray(expectedStudents)||!expectedStudents.length||!expectedStudents.every(id)||new Set(expectedStudents).size!==expectedStudents.length||!Array.isArray(results))return fail('INVALID_ROSTER');
 const roster=new Set(expectedStudents),seen=new Set(),records=[];
 for(const r of results){
  if(!r||!roster.has(r.studentId)||seen.has(r.studentId)||r.evaluationId!==evaluation.id||r.validatedBy!==actorId||!id(r.validationId))return fail('INVALID_OR_DUPLICATE_RESULT');
  seen.add(r.studentId);
  if(r.status==='validated'){
   if(!Number.isFinite(r.score)||r.score<0||r.score>evaluation.maximum)return fail('SCORE_OUT_OF_RANGE');
   records.push({studentId:r.studentId,status:r.status,score:r.score,validationId:r.validationId});
  }else if(['absent','exempt','neutralized','missing_justified'].includes(r.status)){
   if(r.score!==undefined&&r.score!==null||!id(r.exceptionRuleId)||!id(r.reason))return fail('UNQUALIFIED_EXCEPTION');
   records.push({studentId:r.studentId,status:r.status,score:null,validationId:r.validationId,exceptionRuleId:r.exceptionRuleId});
  }else return fail('UNVALIDATED_RESULT');
 }
 if(seen.size!==roster.size)return fail('INCOMPLETE_ROSTER');
 return {status:'ready_for_server_publication',evaluationId:evaluation.id,expectedVersion:evaluation.version,records};
}
