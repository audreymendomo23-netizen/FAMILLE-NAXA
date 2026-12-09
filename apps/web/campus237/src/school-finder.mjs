// CDC §41. Transparent organic comparison, no notification to current school, no paid rank.
export function schoolFinder({offers,criteria,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'unavailable',reason});
 const fields=['city','level','section','type','services','maxFeesXaf','placesRequired'];
 if(!Array.isArray(offers)||!criteria||typeof criteria!=='object'||Object.keys(criteria).some(k=>!fields.includes(k))||!Number.isSafeInteger(now)||now<0)return fail('INVALID_CONTEXT');
 for(const k of ['city','level','section','type'])if(criteria[k]!==undefined&&!id(criteria[k]))return fail('INVALID_CRITERION');
 if(criteria.services!==undefined&&(!Array.isArray(criteria.services)||!criteria.services.every(id)))return fail('INVALID_CRITERION');
 if(criteria.maxFeesXaf!==undefined&&(!Number.isSafeInteger(criteria.maxFeesXaf)||criteria.maxFeesXaf<0)||criteria.placesRequired!==undefined&&(!Number.isSafeInteger(criteria.placesRequired)||criteria.placesRequired<1))return fail('INVALID_CRITERION');
 const seen=new Set(),results=[];
 for(const o of offers){
  if(!o||o.status!=='published'||o.schoolVerified!==true||o.moderationApproved!==true)continue;
  if(!id(o.id)||!id(o.schoolId)||!id(o.name)||seen.has(o.id)||!Number.isSafeInteger(o.validFrom)||!Number.isSafeInteger(o.validUntil)||o.validUntil<=o.validFrom||!Number.isSafeInteger(o.updatedAt)||o.updatedAt<0||o.updatedAt>now)return fail('INVALID_OFFER');
  seen.add(o.id);if(now<o.validFrom||now>=o.validUntil)continue;
  if(['city','level','section','type'].some(k=>o[k]!=null&&!id(o[k]))||o.services!=null&&(!Array.isArray(o.services)||!o.services.every(id))||['feesXaf','declaredPlaces'].some(k=>o[k]!=null&&(!Number.isSafeInteger(o[k])||o[k]<0)))return fail('INVALID_OFFER');
  const matched=[],unknown=[],mismatch=[];
  for(const k of fields){if(criteria[k]===undefined)continue;const v=k==='maxFeesXaf'?o.feesXaf:k==='placesRequired'?o.declaredPlaces:o[k];if(v==null){unknown.push(k);continue}const match=k==='maxFeesXaf'?v<=criteria[k]:k==='placesRequired'?v>=criteria[k]:k==='services'?criteria[k].every(x=>v.includes(x)):v===criteria[k];(match?matched:mismatch).push(k)}
  results.push({offerId:o.id,schoolId:o.schoolId,name:o.name,city:o.city??null,level:o.level??null,section:o.section??null,type:o.type??null,services:o.services??null,feesXaf:o.feesXaf??null,declaredPlaces:o.declaredPlaces??null,updatedAt:o.updatedAt,matched,unknown,mismatch});
 }
 results.sort((a,b)=>a.mismatch.length-b.mismatch.length||b.matched.length-a.matched.length||a.unknown.length-b.unknown.length||a.offerId.localeCompare(b.offerId));
 return {status:'calculated',results,ranking:'criteria_only',notifyOrigin:false};
}
