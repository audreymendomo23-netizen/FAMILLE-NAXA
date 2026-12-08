// Presentation only: server authorization and activity scope remain authoritative.
const operational=['cash','stock','catalog','purchases','customers','finance','team'];
const management=['catalog','purchases','customers','finance'];
const order={
 promoteur:['overview','finance','customers','purchases','catalog','stock','cash','team','billing','security','profile','assistance'],
 manager:['overview','cash','stock','purchases','catalog','customers','finance','team','security','billing','profile','assistance'],
 staff:['overview','cash','stock','team','profile','security','billing','assistance']
};
const headings={
 promoteur:{title:'Pilotage de votre entreprise',description:'Suivez les résultats et les décisions de vos activités autorisées.',quick:['finance','stock','customers','team']},
 manager:{title:'Gestion de votre site',description:'Organisez les opérations, les stocks et votre équipe selon vos délégations.',quick:['cash','stock','purchases','team']},
 staff:{title:'Votre espace de travail',description:'Retrouvez les opérations de votre poste et vos informations personnelles.',quick:['cash','stock','team','profile']}
};
export function routeIds(role){return Object.hasOwn(order,role)?[...order[role]]:[]}
export function safeWorkspaceRoute(route,role){return routeIds(role).includes(route)?route:'overview'}
export function workspaceGroup(id){return id==='overview'?'Accueil':operational.includes(id)?'Activité professionnelle':id==='billing'?'Abonnement et droits':id==='security'||id==='profile'?'Compte et sécurité':'Aide'}
export function workspaceLabel(id,label,role){return id==='billing'&&role==='staff'?'Mes droits':id==='team'&&role==='staff'?'Mon pointage':label}
const professionalQuick={"director":["finance","customers","stock","team"],"site_manager":["stock","cash","purchases","team"],"stock_manager":["stock","catalog","purchases"],"buyer":["purchases","catalog","stock"],"cashier":["cash","stock","team"],"accountant":["finance","cash","purchases"],"auditor":["finance","stock","security"],"delivery":["stock","team","assistance"],"territory_manager":["customers","team","stock"],"sales":["stock","team","assistance"],"picker":["stock","catalog"],"collection":["cash","team"],"crm":["stock","team","assistance"]};
export function workspaceHome(role,functionCode=null){if(!Object.hasOwn(headings,role))return null;const h=headings[role];const quick=role!=='promoteur'&&Object.hasOwn(professionalQuick,functionCode)?professionalQuick[functionCode].filter(id=>routeIds(role).includes(id)):h.quick;return {...h,quick:[...quick]}}
export function activityGroups(rows,profiles){if(!Array.isArray(rows))throw Error('INVALID_ACTIVITIES');const known=new Map(profiles);const groups={retailer:[],distributor:[]};for(const row of rows){if(!row||typeof row.id!=='string'||!row.id||typeof row.display_name!=='string'||!known.has(row.profile_code)||!Object.hasOwn(groups,row.universe_code))continue;const expected=profiles.findIndex(([code])=>code===row.profile_code)<14?'retailer':'distributor';if(row.universe_code!==expected)continue;groups[expected].push({id:row.id,name:row.display_name,profile:known.get(row.profile_code),code:row.profile_code});}return groups}

// Reorder presentation only; maintain the exact historic route set, including secondary destinations.
export function orderedWorkspaceRoutes(role,functionCode=null){const original=routeIds(role);if(!original.length||role==='promoteur'||!Object.hasOwn(professionalQuick,functionCode))return original;const preferred=['overview',...workspaceHome(role,functionCode).quick];return [...new Set([...preferred.filter(id=>original.includes(id)),...original])];}

 // C03/P1: all authorized presentation routes remain available in every viewport.
 export const workspaceGroupOrder=Object.freeze(['Accueil','Activité professionnelle','Abonnement et droits','Compte et sécurité','Aide']);
 export function workspaceRouteGroups(role,functionCode=null){
  const ordered=orderedWorkspaceRoutes(role,functionCode);
  return workspaceGroupOrder.map(label=>({label,ids:ordered.filter(id=>workspaceGroup(id)===label)})).filter(g=>g.ids.length>0);
 }
