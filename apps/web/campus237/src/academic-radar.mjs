// CDC §47.1–2. Candidate subject rank on verified server corpus, integer score units; no public cohort data. Conservative complete common published set; configurable weighting supplied, ties competition. No authorization endpoint.
export function academicRadar({cohort,studentId,expectedEvaluationIds,rows,computedAt}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'unavailable',reason});
 const keys=['schoolId','sectionId','levelId','classId','subjectId','periodId','ruleVersion'];
 if(!cohort||!keys.every(k=>id(cohort[k]))||!id(studentId)||!Array.isArray(cohort.studentIds)||!cohort.studentIds.every(id)||new Set(cohort.studentIds).size!==cohort.studentIds.length||!cohort.studentIds.includes(studentId)||!Array.isArray(expectedEvaluationIds)||!expectedEvaluationIds.length||!expectedEvaluationIds.every(id)||new Set(expectedEvaluationIds).size!==expectedEvaluationIds.length||!Array.isArray(rows)||!Number.isSafeInteger(computedAt)||computedAt<0)return fail('INVALID_CONTEXT');
 const students=new Set(cohort.studentIds),expected=new Set(expectedEvaluationIds),seen=new Set(),matrix=new Map(),specs=new Map();
 for(const row of rows){
  if(!row||!keys.every(k=>row[k]===cohort[k])||!students.has(row.studentId)||!expected.has(row.evaluationId))return fail('SCOPE_MISMATCH');
  if(row.status!=='published')continue;
  const key=JSON.stringify([row.studentId,row.evaluationId]);
  if(seen.has(key))return fail('DUPLICATE_RESULT');seen.add(key);
  if(!Number.isSafeInteger(row.maximum)||row.maximum<=0||row.maximum>100000||!Number.isSafeInteger(row.weight)||row.weight<=0||row.weight>10000)return fail('INVALID_RULE');
  const spec=specs.get(row.evaluationId);
  if(spec&&(spec.maximum!==row.maximum||spec.weight!==row.weight))return fail('INCOMPARABLE_RULES');
  specs.set(row.evaluationId,{maximum:row.maximum,weight:row.weight});
  if(row.score===null){if(!['absent','exempt','neutralized','missing_justified'].includes(row.exception)||typeof row.exceptionRuleId!=='string'||!row.exceptionRuleId)return fail('UNQUALIFIED_EXCEPTION');continue}
  if(!Number.isSafeInteger(row.score)||row.score<0||row.score>row.maximum)return fail('INVALID_SCORE');
  if(!matrix.has(row.studentId))matrix.set(row.studentId,new Map());
  matrix.get(row.studentId).set(row.evaluationId,row.score);
 }
 const published=[...specs.keys()];
 if(!published.length)return fail('NO_PUBLISHED_RESULTS');
 // Initial conservative rule: same complete published set, no imputation; exact rational arithmetic.
 const comparable=[];
 let denominator=1n;
 for(const ev of published)denominator*=BigInt(specs.get(ev).maximum);
 const weight=published.reduce((a,e)=>a+BigInt(specs.get(e).weight),0n);
 for(const student of students){
  const m=matrix.get(student);if(!m||published.some(e=>!m.has(e)))continue;
  const sum=published.reduce((a,e)=>{const s=specs.get(e);return a+BigInt(m.get(e))*BigInt(s.weight)*(denominator/BigInt(s.maximum))},0n);
  comparable.push({student,sum});
 }
 const own=comparable.find(x=>x.student===studentId);if(!own||comparable.length<2)return fail('INSUFFICIENT_COMPARABLE_RESULTS');
 const rank=1+comparable.filter(x=>x.sum>own.sum).length;
 return {status:'provisional',studentId,schoolId:cohort.schoolId,classId:cohort.classId,subjectId:cohort.subjectId,periodId:cohort.periodId,ruleVersion:cohort.ruleVersion,rank,cohortSize:students.size,comparableCount:comparable.length,evaluationCount:published.length,expectedCount:expected.size,coveragePercent:Math.floor(100*published.length/expected.size),partial:published.length<expected.size||comparable.length<students.size||published.length<2,computedAt,tieRule:'competition'};
}
