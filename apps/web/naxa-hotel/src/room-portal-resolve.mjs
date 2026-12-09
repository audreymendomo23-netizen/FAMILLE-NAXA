// §18: opaque public room QR resolution, never a credential.
export function roomPortalResolve({token,registry,hotel,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(token)||!Array.isArray(registry)||!hotel||!id(hotel.siteId)||!id(hotel.organizationId)||hotel.portalEnabled!==true||!Number.isSafeInteger(now)||now<0)return fail('INVALID_PORTAL');
 const matches=registry.filter(r=>r&&r.opaqueToken===token);if(matches.length!==1)return fail('UNKNOWN_PORTAL');
 const r=matches[0];if(r.status!=='active'||r.siteId!==hotel.siteId||r.organizationId!==hotel.organizationId||!id(r.roomId)||!Number.isSafeInteger(r.expiresAt)||now>=r.expiresAt)return fail('INACTIVE_PORTAL');
 return {status:'public_catalogue_only',siteId:hotel.siteId,portalRef:r.id,entries:['hotel_services','external_services','loyable_marketplace','naxa_pharmacy'],authenticated:false,roomChargeAuthorized:false,guestDataAllowed:false};
}
