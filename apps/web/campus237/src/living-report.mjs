// CDC §§9,47.1. Configured coefficients, rounding, score scale, validated vs published; provisional only. Integer score units, no automatic zero; no authorization endpoint.
export function livingReport({student,period,policy,results,audience,computedAt}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'unavailable',reason});
 if(!student||!id(student.id)||!id(student.schoolId)||!id(student.classId)||!period||!id(period.id)||period.schoolId!==student.schoolId||!policy||!id(policy.version)||!Number.isSafeInteger(policy.scale)||policy.scale<1||policy.scale>100||!['half_up','truncate'].includes(policy.rounding)||!Number.isInteger(policy.decimals)||policy.decimals<0||policy.decimals>3||!Array.isArray(policy.subjects)||!policy.subjects.length||policy.subjects.length>100||!Array.isArray(results)||!['internal','parent'].includes(audience)||!Number.isSafeInteger(computedAt)||computedAt<0)return fail('INVALID_CONTEXT');
 const subjects=new Map(),expected=new Map();
 for(const s of policy.subjects){if(!s||!id(s.id)||subjects.has(s.id)||!Number.isSafeInteger(s.coefficient)||s.coefficient<1||s.coefficient>1000||!Array.isArray(s.evaluations)||!s.evaluations.length||s.evaluations.length>100)return fail('INVALID_POLICY');subjects.set(s.id,s);for(const e of s.evaluations){if(!e||!id(e.id)||expected.has(e.id)||!Number.isSafeInteger(e.maximum)||e.maximum<1||e.maximum>100000||!Number.isSafeInteger(e.weight)||e.weight<1||e.weight>10000)return fail('INVALID_POLICY');expected.set(e.id,{...e,subjectId:s.id})}}
 const rows=new Map();let count=0;
 for(const r of results){if(!r||r.studentId!==student.id||r.schoolId!==student.schoolId||r.classId!==student.classId||r.periodId!==period.id||r.ruleVersion!==policy.version||!expected.has(r.evaluationId)||expected.get(r.evaluationId).subjectId!==r.subjectId)return fail('SCOPE_MISMATCH');
  if(r.status!=='published'&&(audience==='parent'||r.status!=='validated'))continue;
  if(rows.has(r.evaluationId))return fail('DUPLICATE_RESULT');
  const e=expected.get(r.evaluationId);
  if(r.score===null){if(!['absent','exempt','neutralized','missing_justified'].includes(r.exception)||!id(r.exceptionRuleId))return fail('UNQUALIFIED_EXCEPTION')}
  else if(!Number.isSafeInteger(r.score)||r.score<0||r.score>e.maximum)return fail('INVALID_SCORE');
  rows.set(r.evaluationId,r);count++;
 }
 const factor=10n**BigInt(policy.decimals),scale=BigInt(policy.scale);
 const rounded=(num,den)=>Number(policy.rounding==='half_up'?(2n*num*factor+den)/(2n*den):num*factor/den)/Number(factor);
 const list=[];let overallNum=0n,overallDen=1n,coeffTotal=0n;
 for(const s of subjects.values()){
  const available=s.evaluations.filter(e=>rows.has(e.id)&&rows.get(e.id).score!==null);
  if(!available.length){list.push({subjectId:s.id,average:null,included:0,expected:s.evaluations.length});continue}
  let den=1n;for(const e of available)den*=BigInt(e.maximum);
  let num=0n,weight=0n;for(const e of available){num+=BigInt(rows.get(e.id).score)*BigInt(e.weight)*(den/BigInt(e.maximum));weight+=BigInt(e.weight)}
  num*=scale;den*=weight;
  list.push({subjectId:s.id,average:rounded(num,den),included:available.length,expected:s.evaluations.length});
  overallNum=overallNum*den+num*BigInt(s.coefficient)*overallDen;overallDen*=den;coeffTotal+=BigInt(s.coefficient);
 }
 return {status:'provisional',studentId:student.id,schoolId:student.schoolId,periodId:period.id,ruleVersion:policy.version,subjects:list,average:coeffTotal?rounded(overallNum,overallDen*coeffTotal):null,coveragePercent:Math.floor(100*count/expected.size),partial:count<expected.size||list.some(s=>s.included<s.expected),computedAt};
}
