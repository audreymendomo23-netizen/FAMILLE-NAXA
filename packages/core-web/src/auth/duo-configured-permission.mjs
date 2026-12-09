// H9/Campus §2: scoped configurable profile with explicit denials and non-escalation ceiling.
export function configuredPermission({session,profile,permission,resource,now}={}){
 const deny=reason=>({status:'denied',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!session||!['naxa-hotel','campus237'].includes(session.appId)||session.status!=='active'||session.deviceActive!==true||!id(session.userId)||!id(session.organizationId)||!Array.isArray(session.siteIds)||!id(permission)||!resource||resource.appId!==session.appId||resource.organizationId!==session.organizationId||!id(resource.siteId)||!session.siteIds.includes(resource.siteId)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(session.expiresAt)||now>=session.expiresAt)return deny('SESSION_SCOPE');
 if(!profile||profile.appId!==session.appId||profile.organizationId!==session.organizationId||profile.siteId!==resource.siteId||profile.id!==session.profileId||profile.status!=='approved'||!Number.isSafeInteger(profile.version)||profile.version!==session.profileVersion||!Number.isSafeInteger(profile.from)||!Number.isSafeInteger(profile.until)||now<profile.from||now>=profile.until||!Array.isArray(profile.allowed)||!profile.allowed.every(id)||!Array.isArray(profile.denied)||!profile.denied.every(id))return deny('PROFILE_REQUIRED');
 // Both explicit policy and hard server-owned domain permission ceiling must allow the action.
 if(!Array.isArray(session.domainPermissionCeiling)||!session.domainPermissionCeiling.includes(permission)||profile.denied.includes(permission)||!profile.allowed.includes(permission))return deny('PERMISSION_DENIED');
 if(profile.assignmentOnly===true&&(!Array.isArray(session.assignedResourceIds)||!id(resource.id)||!session.assignedResourceIds.includes(resource.id)))return deny('ASSIGNMENT_REQUIRED');
 return {status:'eligible_for_server_check',permission,profileVersion:profile.version,requiresDomainAuthorization:true};
}
