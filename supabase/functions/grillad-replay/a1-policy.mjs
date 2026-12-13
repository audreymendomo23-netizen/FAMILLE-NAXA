// Deliberately only two A1 actions; authorization remains in the live RPC.
export function replayPlatformAllowed(platform,enabled){return platform==='web'||(enabled===true&&platform==='android')}
export function replayA1Allowed({enabled,body,userId,ownerId,org,siteA,siteB}){
 if(enabled!==true||!body||!ownerId||userId!==ownerId||body.org!==org||![siteA,siteB].includes(body.site))return false;
 const keys=Object.keys(body).sort().join(',');
 if(body.action==='organization_preference_get')return keys==='action,org,site';
 return body.action==='organization_preference_set'&&keys==='action,mode,org,revision,site'&&['solo','team','multisite'].includes(body.mode)&&Number.isSafeInteger(body.revision)&&body.revision>=0&&body.revision<=2147483647;
}
