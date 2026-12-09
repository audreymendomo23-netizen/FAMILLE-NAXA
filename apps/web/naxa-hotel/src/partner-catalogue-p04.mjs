import {hotelPortal} from './guest-portal.mjs';
// Provider snapshots and freshness policy must be obtained by the server, not public form.
export function partnerCatalogueP04({hotel,internal,snapshots,policy,now}={}){
 const deny=reason=>({status:'unavailable',reason});
 if(!hotel||!policy||policy.approved!==true||policy.siteId!==hotel.siteId||policy.organizationId!==hotel.organizationId||!Number.isSafeInteger(policy.maxAgeMs)||policy.maxAgeMs<1||!Number.isSafeInteger(now)||now<0||!Array.isArray(snapshots))return deny('POLICY');
 const providers=['zipple','naxa-services'],external=[],states=[];
 for(const provider of providers){
  const matches=snapshots.filter(s=>s?.provider===provider);
  if(matches.length>1)return deny('AMBIGUOUS_SOURCE');
  const s=matches[0];
  if(!s||s.verified!==true||s.siteId!==hotel.siteId||s.organizationId!==hotel.organizationId||s.status!=='available'||!Number.isSafeInteger(s.fetchedAt)||s.fetchedAt<0||s.fetchedAt>now||!Array.isArray(s.offers)){states.push({provider,status:'unavailable'});continue}
  const stale=now-s.fetchedAt>policy.maxAgeMs;
  states.push({provider,status:stale?'stale':'fresh',asOf:s.fetchedAt});
  for(const offer of s.offers){if(!offer||offer.sourceApp!==provider||!Number.isSafeInteger(offer.updatedAt)||offer.updatedAt>s.fetchedAt)return deny('SOURCE_SCOPE');external.push({...offer,availability:stale||now-offer.updatedAt>policy.maxAgeMs?'unconfirmed':offer.availability})}
 }
 const view=hotelPortal({hotel,internal,external,asOf:now});
 return view.status==='public_catalogue'?{...view,providers:states,realTime:false}:view;
}
