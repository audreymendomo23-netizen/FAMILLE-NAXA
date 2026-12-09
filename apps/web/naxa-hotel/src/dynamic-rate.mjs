// Hôtel §5: suggestion configurable sur occupation confirmée, pas de prix auto.
export function rateSuggestion({roomType,forecast,baseline,policy,actor,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!roomType||!['id','siteId','organizationId'].every(k=>id(roomType[k]))||!forecast||forecast.roomTypeId!==roomType.id||!baseline||baseline.roomTypeId!==roomType.id||forecast.date!==baseline.date||!id(forecast.date)||forecast.status!=='verified'||!Number.isSafeInteger(forecast.sellable)||forecast.sellable<=0||!Number.isSafeInteger(forecast.confirmed)||forecast.confirmed<0||forecast.confirmed>forecast.sellable||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(forecast.asOf)||forecast.asOf>now||!actor||!id(actor.id)||actor.role!=='manager'||!['siteId','organizationId'].every(k=>[forecast,baseline,actor,policy].every(x=>x&&x[k]===roomType[k])))return fail('INVALID_CONTEXT');
 if(!policy||policy.status!=='approved'||!id(policy.version)||!Number.isSafeInteger(policy.maxAgeMs)||policy.maxAgeMs<0||now-forecast.asOf>policy.maxAgeMs||!Number.isSafeInteger(baseline.amountXaf)||baseline.amountXaf<=0||!Number.isSafeInteger(policy.minXaf)||policy.minXaf<0||!Number.isSafeInteger(policy.maxXaf)||policy.maxXaf<policy.minXaf||!Array.isArray(policy.bands))return fail('POLICY_OR_FRESHNESS');
 const occupancyBps=Number(BigInt(forecast.confirmed)*10000n/BigInt(forecast.sellable));
 const bands=policy.bands;
 if(bands.some(b=>!b||!Number.isInteger(b.fromBps)||!Number.isInteger(b.toBps)||b.fromBps<0||b.toBps>10001||b.fromBps>=b.toBps||!Number.isInteger(b.adjustBps)||b.adjustBps< -10000||b.adjustBps>10000))return fail('INVALID_BANDS');
 const matches=bands.filter(b=>occupancyBps>=b.fromBps&&occupancyBps<b.toBps);if(matches.length!==1)return fail('BAND_REVIEW');
 const raw=(BigInt(baseline.amountXaf)*BigInt(10000+matches[0].adjustBps)+5000n)/10000n;
 const suggested=raw<BigInt(policy.minXaf)?policy.minXaf:raw>BigInt(policy.maxXaf)?policy.maxXaf:Number(raw);
 return {status:'suggestion_only',roomTypeId:roomType.id,date:forecast.date,baseXaf:baseline.amountXaf,suggestedXaf:suggested,occupancyBps,policyVersion:policy.version,requiresManagerApproval:true,pricePublished:false};
}
