// Campus §17: rights-based resource eligibility, free access, no licensed download bypass. No real asset delivery.
export function knowledgeAccess({resource,actor,action,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'denied',reason});
 if(!resource||!id(resource.id)||!id(resource.sourceRef)||!id(resource.licenseRef)||resource.status!=='published'||resource.humanReviewed!==true||!resource.rights||resource.rights.verified!==true||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(resource.rights.expiresAt)||resource.rights.expiresAt<=now||!actor||actor.appId!=='campus237'||!id(actor.id)||actor.status!=='active'||!['parent','student','teacher'].includes(actor.role)||!['read','download','redistribute'].includes(action))return fail('INVALID_CONTEXT');
 if(action==='redistribute')return fail('REDISTRIBUTION_NOT_SUPPORTED');
 if(resource.rights.read!==true)return fail('READ_NOT_LICENSED');
 if(action==='download'&&(resource.rights.download!==true||resource.delivery==='external_link'||!id(resource.assetRef)))return fail('DOWNLOAD_NOT_LICENSED');
 if(action==='read'&&resource.delivery==='external_link'&&!id(resource.externalRef))return fail('MISSING_LINK');
 if(resource.delivery!=='external_link'&&resource.delivery!=='licensed_asset'||resource.delivery==='licensed_asset'&&!id(resource.assetRef))return fail('INVALID_DELIVERY');
 return {status:'eligible_for_server_access',resourceId:resource.id,action,sourceRef:resource.sourceRef,licenseRef:resource.licenseRef,delivery:resource.delivery,reference:resource.delivery==='external_link'?resource.externalRef:resource.assetRef,priceXaf:0};
}
