// Approved straight-line full-period model; proration separately reviewed.
export function depreciationSchedule({asset,policy,actor,periods}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!asset||!['naxa-hotel','campus237'].includes(asset.appId)||!['id','organizationId','siteId'].every(k=>id(asset[k]))||asset.status!=='in_service'||!Number.isSafeInteger(asset.costXaf)||asset.costXaf<=0||!Number.isSafeInteger(asset.residualXaf)||asset.residualXaf<0||asset.residualXaf>asset.costXaf||!actor||actor.role!=='finance_manager'||!['appId','organizationId','siteId'].every(k=>actor[k]===asset[k])||!policy||policy.assetId!==asset.id||policy.status!=='approved'||!id(policy.professionalApprovalRef)||!id(policy.version)||policy.method!=='straight_line_full_periods'||!Number.isInteger(policy.lifePeriods)||policy.lifePeriods<1||policy.lifePeriods>600||!Array.isArray(periods)||periods.length!==policy.lifePeriods)return fail('APPROVED_ASSET_POLICY_REQUIRED');
 const seen=new Set();let last=-1;for(const p of periods){if(!p||!id(p.id)||seen.has(p.id)||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)||p.start<0||p.start>=p.end||last!==-1&&p.start!==last)return fail('INVALID_PERIODS');seen.add(p.id);last=p.end}
 if(periods[0].start!==asset.inServiceAt)return fail('PRORATION_REVIEW_REQUIRED');
 const base=BigInt(asset.costXaf-asset.residualXaf),n=BigInt(periods.length),q=base/n,r=base%n;let cumulative=0n;
 const rows=periods.map((p,i)=>{const amount=q+(BigInt(i)<r?1n:0n);cumulative+=amount;return {periodId:p.id,amountXaf:Number(amount),bookValueXaf:asset.costXaf-Number(cumulative)}});
 return {status:'calculated_depreciation_schedule',assetId:asset.id,policyVersion:policy.version,rows,totalXaf:Number(base),postingConfirmed:false};
}
