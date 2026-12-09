// §17 domain 17: metered consumption and configured anomaly threshold.
export function utilityReading({meter,previous,reading,actor,policy}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!meter||!['id','siteId','organizationId'].every(k=>id(meter[k]))||!['water_litre','electricity_wh'].includes(meter.unit)||!actor||!id(actor.id)||actor.siteId!==meter.siteId||actor.organizationId!==meter.organizationId||!['maintenance','manager'].includes(actor.role)||!previous||!reading||previous.meterId!==meter.id||reading.meterId!==meter.id||!id(reading.id)||reading.id===previous.id||!Number.isSafeInteger(previous.value)||previous.value<0||!Number.isSafeInteger(reading.value)||reading.value<previous.value||!Number.isSafeInteger(previous.at)||!Number.isSafeInteger(reading.at)||reading.at<=previous.at)return fail('INVALID_READING');
 if(!policy||policy.status!=='approved'||policy.meterId!==meter.id||!id(policy.version)||!Number.isSafeInteger(policy.maxDelta)||policy.maxDelta<0)return fail('POLICY_REQUIRED');
 const delta=reading.value-previous.value;
 return {status:'ready_for_server_review',meterId:meter.id,readingId:reading.id,previousId:previous.id,unit:meter.unit,delta,alert:delta>policy.maxDelta,policyVersion:policy.version};
}
