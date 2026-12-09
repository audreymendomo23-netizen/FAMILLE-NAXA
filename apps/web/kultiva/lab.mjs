// Deterministic laboratory and source admission. Not a trained agronomic model.
export function scenario({baselineHarvestG,lossBasisPoints,priceXafPerKg,declaredCostXaf}={}){
 if(![baselineHarvestG,lossBasisPoints,priceXafPerKg,declaredCostXaf].every(Number.isSafeInteger)||baselineHarvestG<0||lossBasisPoints<0||lossBasisPoints>10000||priceXafPerKg<0||declaredCostXaf<0)throw Error('INVALID_SCENARIO');
 const harvest=BigInt(baselineHarvestG)*BigInt(10000-lossBasisPoints)/10000n;
 const revenue=harvest*BigInt(priceXafPerKg)/1000n;
 return {mode:'simulation',harvestG:harvest.toString(),grossXaf:revenue.toString(),differenceXaf:(revenue-BigInt(declaredCostXaf)).toString(),forecast:false};
}
export function vegetationIndex(nir,red){
 if(![nir,red].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1)||nir+red===0)return null;
 return (nir-red)/(nir+red);
}
export function assessObservation(o,now,maxAgeMs){
 if(!o||!['sentinel-2','sentinel-1','nasa-power','manual'].includes(o.source)||typeof o.observedAt!=='string'||!Number.isFinite(Date.parse(o.observedAt))||!Number.isFinite(now)||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<=0)return {status:'unavailable'};
 const age=now-Date.parse(o.observedAt);
 if(age<0)return {status:'invalid_time'};
 if(age>maxAgeMs)return {status:'stale',ageMs:age};
 if(o.source==='sentinel-2'&&(!Number.isFinite(o.cloudPercent)||o.cloudPercent<0||o.cloudPercent>100||o.cloudPercent>30))return {status:'quality_review',ageMs:age};
 return {status:'candidate',ageMs:age,diagnostic:false};
}
export function agronomicAdvice({observations=[],approvedCorpus=[]}={}){
 // No corpus content bundled or fabricated. No pesticide recommendations.
 const usable=approvedCorpus.filter(x=>x?.reviewed===true&&typeof x.source==='string'&&x.source.startsWith('https://')&&typeof x.version==='string'&&x.version&&typeof x.topic==='string'&&x.topic&&typeof x.guidance==='string'&&x.guidance.trim()&&x.guidance.length<=1000);
 const matches=usable.filter(x=>observations.some(o=>o?.topic===x.topic));
 return matches.length?{status:'review_required',references:matches.map(x=>({source:x.source,version:x.version,topic:x.topic})),requiresHumanDecision:true}:{status:'abstain',reason:'Aucune connaissance validée correspondant aux observations',requiresHumanDecision:true};
}
