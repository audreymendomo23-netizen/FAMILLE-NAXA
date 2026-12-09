// Campus §20.2/H9: approved dated payroll inputs, exact XAF totals. Does not calculate legal rates, contributions or execute payroll.
export function payrollPreview({employee,period,policy,lines,actor}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'review_required',reason});
 const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
 if(!employee||!['naxa-hotel','campus237'].includes(employee.appId)||!['id','organizationId','siteId'].every(k=>id(employee[k]))||!period||!id(period.id)||period.status!=='open'||!day(period.from)||!day(period.until)||period.from>period.until||!actor||!id(actor.id)||!['payroll_manager','accountant'].includes(actor.role)||!['appId','organizationId','siteId'].every(k=>employee[k]===period[k]&&employee[k]===actor[k])||!Array.isArray(lines)||!lines.length)return fail('INVALID_SCOPE');
 if(!policy||policy.status!=='approved'||!id(policy.version)||!id(policy.professionalApprovalRef)||policy.appId!==employee.appId||policy.organizationId!==employee.organizationId||!day(policy.from)||!day(policy.until)||policy.from>period.from||policy.until<period.until||!Array.isArray(policy.allowedCodes)||!policy.allowedCodes.every(id)||!Array.isArray(policy.requiredCodes)||!policy.requiredCodes.every(id))return fail('POLICY_REQUIRED');
 let gross=0n,deductions=0n;const seen=new Set(),codes=new Set();
 for(const l of lines){if(!l||!id(l.id)||seen.has(l.id)||!id(l.sourceRef)||l.employeeId!==employee.id||l.periodId!==period.id||l.policyVersion!==policy.version||l.status!=='validated'||!policy.allowedCodes.includes(l.code)||!['earning','deduction'].includes(l.kind)||!Number.isSafeInteger(l.amountXaf)||l.amountXaf<0)return fail('INVALID_LINE');seen.add(l.id);codes.add(l.code);if(l.kind==='earning')gross+=BigInt(l.amountXaf);else deductions+=BigInt(l.amountXaf)}
 if(policy.requiredCodes.some(c=>!codes.has(c)))return fail('MISSING_REQUIRED_COMPONENT');
 if(deductions>gross||gross>BigInt(Number.MAX_SAFE_INTEGER))return fail('TOTAL_REVIEW');
 return {status:'ready_for_professional_review',employeeId:employee.id,periodId:period.id,policyVersion:policy.version,currency:'XAF',grossXaf:Number(gross),deductionsXaf:Number(deductions),netXaf:Number(gross-deductions)};
}
