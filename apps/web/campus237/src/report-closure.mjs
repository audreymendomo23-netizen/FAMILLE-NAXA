import {livingReport} from './living-report.mjs';
// §47.1: clôture conseil/direction via moteur bulletin existant.
export function reportClosureCore({student,period,policy,results,actor,council,now}={},calculate){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!student||!id(student.id)||!id(student.schoolId)||!period||period.schoolId!==student.schoolId||period.state!=='council_review'||!id(period.id)||!Number.isSafeInteger(period.version)||period.version<0||!actor||!id(actor.id)||actor.role!=='director'||actor.schoolId!==student.schoolId||actor.delegationVerified!==true||!policy||policy.schoolId!==student.schoolId||policy.status!=='approved'||!Array.isArray(results)||results.some(r=>!r||r.status!=='published')||!council||council.studentId!==student.id||council.schoolId!==student.schoolId||council.periodId!==period.id||council.ruleVersion!==policy.version||council.status!=='approved'||!id(council.ref)||!Number.isSafeInteger(now)||now<0||typeof calculate!=='function')return fail('CLOSURE_PREREQUISITES');
 const report=calculate({student,period,policy,results,audience:'internal',computedAt:now});
 if(!report||report.status!=='provisional'||report.coveragePercent!==100||report.average===null)return fail('INCOMPLETE_REPORT');
 if(report.partial&&council.exceptionsApproved!==true)return fail('EXCEPTIONS_REVIEW');
 return {status:'ready_for_official_publication',studentId:student.id,schoolId:student.schoolId,periodId:period.id,expectedVersion:period.version,ruleVersion:policy.version,councilRef:council.ref,report,immutableSnapshotRequired:true,published:false};
}

export const prepareReportClosure=input=>reportClosureCore(input,livingReport);
