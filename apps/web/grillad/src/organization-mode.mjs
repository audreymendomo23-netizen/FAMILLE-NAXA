// Presentation only: authoritative site and staff entitlements remain on the server.
export function organizationContext(site,sites,pilotage){
 const owner=site?.role==='owner';
 const ids=new Set((Array.isArray(sites)?sites:[]).filter(s=>s?.org===site?.org&&typeof s.site==='string'&&s.site).map(s=>s.site));
 const plan=pilotage?.plan;
 const premium=['grillad_premium_month','grillad_premium_year'].includes(plan);
 const known=Array.isArray(pilotage?.team);
 const team=known&&pilotage.team.some(m=>m?.role==='seller'||m?.role==='manager');
 const modes=owner?['solo','team',...(premium?['multisite']:[])]:[];
 return {owner,premium,sites:ids.size,team:known?team:null,modes,actual:ids.size>1?'multisite':team?'team':known?'solo':null,centralized:premium&&pilotage?.network_allowed===true};
}
export function organizationPreference(context,requested){
 if(!context?.owner)return null;
 // A real active team/network must not be represented as a sole operator.
 if(context.actual==='multisite')return 'multisite';
 if(context.actual==='team'&&requested==='solo')return 'team';
 return context.modes.includes(requested)?requested:context.actual??'solo';
}
export function preferenceKey(user,org){return typeof user==='string'&&user&&typeof org==='string'&&org?'grillad:organization-mode:'+encodeURIComponent(user)+':'+encodeURIComponent(org):null}
