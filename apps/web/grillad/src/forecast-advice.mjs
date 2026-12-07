export function forecastAdvice(prediction){const rows=Array.isArray(prediction?.items)?prediction.items:[];const safe=n=>Number.isSafeInteger(n)&&n>=0;const valid=rows.filter(x=>x&&safe(x.quantity)&&safe(x.remaining)&&safe(x.additional_preparation)&&safe(x.observed_days)&&x.observed_days>=3&&['indicative','limited_stock'].includes(x.quality)&&x.additional_preparation===Math.max(0,x.quantity-x.remaining));const c=prediction?.current_service;const projection=safe(c?.projection)&&safe(c?.realized_ca)&&safe(c?.reference_days)&&c.reference_days>=3&&c.quality==='indicative'&&c.projection>=c.realized_ca?c.projection-c.realized_ca:null;return {candidates:valid.filter(x=>x.additional_preparation>0),partial:valid.length!==rows.length||rows.length===0,shortages:valid.some(x=>x.quality==='limited_stock'||x.possible_shortages>0),projection,reference:c?.reference_days??0}}
// Read-only, bounded questions. No execution capability, network, or mutation callback.
export function advisorQuestion(question,labels,prediction,finance){
 const norm=v=>typeof v==='string'?v.trim().normalize('NFC').toLowerCase().replace(/[?？]+$/,'').trim():'';
 const q=norm(question),topics=['CA net','Prévisions','Stocks','Préparations','Résultat indicatif'];
 const topic=topics.find(k=>q&&(q===norm(k)||q===norm(labels(k))));
 const a=forecastAdvice(prediction),safe=n=>Number.isSafeInteger(n)&&n>=0;
 if(!topic)return {kind:'refused',value:null};
 if(topic==='CA net')return {kind:topic,value:safe(finance?.ca)?finance.ca:null};
 if(topic==='Résultat indicatif')return {kind:topic,value:[finance?.ca,finance?.cost,finance?.charges].every(safe)?finance.ca-finance.cost-finance.charges:null};
 if(topic==='Prévisions')return {kind:topic,value:safe(prediction?.ca_estimate)?prediction.ca_estimate:null};
 if(topic==='Stocks')return {kind:topic,value:Array.isArray(prediction?.items)&&prediction.items.length&&prediction.items.every(x=>safe(x?.remaining))?prediction.items.map(x=>({name:x.name,quantity:x.remaining})):null};
 return {kind:topic,value:a.partial?null:a.candidates.map(x=>({name:x.name,quantity:x.additional_preparation}))};
}
