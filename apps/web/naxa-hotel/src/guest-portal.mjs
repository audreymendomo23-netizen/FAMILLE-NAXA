// CDC §18. Four-entry public catalogue projection, excludes external categories provided by hotel. No QR authorization, network call, URL resolution or sensitive action.
export function hotelPortal({hotel,internal,external,asOf}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const no=reason=>({status:'unavailable',reason});
 if(!hotel||hotel.portalEnabled!==true||!id(hotel.siteId)||!id(hotel.organizationId)||!Array.isArray(hotel.internalCategories)||!hotel.internalCategories.every(id)||!Array.isArray(internal)||!Array.isArray(external)||!Number.isSafeInteger(asOf)||asOf<0)return no('INVALID_CONTEXT');
 const categories=new Set(hotel.internalCategories),seen=new Set();
 const publicItem=(v,source)=>({offerId:v.offerId,category:v.category,title:v.title,source,priceXaf:v.priceXaf??null,availability:v.availability,updatedAt:v.updatedAt});
 const valid=v=>v&&id(v.offerId)&&id(v.category)&&id(v.title)&&v.title.length<=200&&(v.priceXaf==null||Number.isSafeInteger(v.priceXaf)&&v.priceXaf>=0)&&['confirmed_available','unconfirmed','unavailable'].includes(v.availability)&&Number.isSafeInteger(v.updatedAt)&&v.updatedAt>=0&&v.updatedAt<=asOf;
 const own=[],partners=[];
 for(const v of internal){if(!valid(v)||v.siteId!==hotel.siteId||v.organizationId!==hotel.organizationId||!categories.has(v.category))return no('INVALID_INTERNAL_OFFER');if(v.published!==true)continue;if(seen.has('hotel:'+v.offerId))return no('DUPLICATE_OFFER');seen.add('hotel:'+v.offerId);own.push(publicItem(v,'hotel'));}
 for(const v of external){if(!v||!['zipple','naxa-services'].includes(v.sourceApp)||v.organizationActive!==true||v.cataloguePublished!==true||v.zoneEligible!==true||v.conditionsEligible!==true||categories.has(v.category))continue;if(!valid(v))return no('INVALID_EXTERNAL_OFFER');const key=v.sourceApp+':'+v.offerId;if(seen.has(key))return no('DUPLICATE_OFFER');seen.add(key);partners.push(publicItem(v,v.sourceApp));}
 return {status:'public_catalogue',asOf,entries:[{id:'hotel_services',offers:own},{id:'external_services',offers:partners},{id:'loyable_marketplace',destination:'loyable_public_marketplace'},{id:'naxa_pharmacy',destination:'naxa_public_medicine_search'}]};
}
