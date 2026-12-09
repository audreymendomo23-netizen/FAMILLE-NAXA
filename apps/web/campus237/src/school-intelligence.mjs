// §21–22: aggregate deterministic indicators and human review, no pupil profiling or autonomous decisions.
export function schoolIntelligence({schoolId,period,actor,snapshot,policy,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 if(!id(schoolId)||!id(period)||!actor||actor.schoolId!==schoolId||!['director','academic_supervisor'].includes(actor.role)||!snapshot||snapshot.schoolId!==schoolId||snapshot.period!==period||snapshot.status!=='verified'||!Number.isSafeInteger(now)||!Number.isSafeInteger(snapshot.asOf)||snapshot.asOf<0||snapshot.asOf>now||!policy||policy.schoolId!==schoolId||policy.status!=='approved'||!id(policy.version)||!Number.isSafeInteger(policy.maxAgeMs)||policy.maxAgeMs<0)return fail('INVALID_SCOPE');
 const fields=[['attendance','attendancePresent','attendanceExpected'],['course_delivery','lessonsCompleted','lessonsExpected'],['evaluation_publication','evaluationsPublished','evaluationsExpected']];
 const ratios=[],suggestions=[];
 for(const [metric,num,den] of fields){if(!Number.isSafeInteger(snapshot[num])||!Number.isSafeInteger(snapshot[den])||snapshot[num]<0||snapshot[den]<snapshot[num])return fail('INVALID_COUNTS');const threshold=policy.thresholds?.[metric];if(typeof threshold!=='number'||!Number.isFinite(threshold)||threshold<0||threshold>100)return fail('INVALID_POLICY');const value=snapshot[den]?100*snapshot[num]/snapshot[den]:null;ratios.push({metric,value,numerator:snapshot[num],denominator:snapshot[den]});if(value!==null&&value<threshold)suggestions.push({metric,action:'human_review',threshold,value});}
 const stale=now-snapshot.asOf>policy.maxAgeMs;
 return {status:stale?'stale':'calculated',schoolId,period,asOf:snapshot.asOf,policyVersion:policy.version,ratios,suggestions:stale?[]:suggestions,individualScoring:false,automaticDecision:false};
}
