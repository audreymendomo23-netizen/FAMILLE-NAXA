// Provenance: apps/web/bootik/src/organization-mode.mjs @ 4b48d367a0ba03650202106bd78376ad177f52e2
// UI preferences only. Never infer membership, grant authorization or change subscription.
const definitions=[["solo","Je travaille seul","Pilotez directement votre activité : caisse, stock, achats et clients.",["cash","stock","purchases","customers"]],["team","Je travaille avec une équipe","Organisez les collaborateurs et leurs responsabilités sans perdre vos propres accès.",["team","stock","cash","purchases"]],["multisite","Je gère plusieurs établissements","Naviguez entre vos sites autorisés et suivez leurs opérations séparément.",["stock","finance","team","purchases"]]];
export function organizationModes(role){return role==='owner'?definitions.map(([id,title,description,quick])=>({id,title,description,quick:[...quick]})):[]}
export function organizationMode(role,requested,allowedRoutes){const m=organizationModes(role).find(x=>x.id===requested);if(!m||!Array.isArray(allowedRoutes))return null;return {...m,quick:m.quick.filter(r=>allowedRoutes.includes(r))}}
export function authorizedSiteSelection(sites,requested){return Array.isArray(sites)&&sites.some(s=>s&&typeof s.id==='string'&&s.id&&s.id===requested)?requested:null}

// Device-local presentation only: no credential, role or entitlement is persisted here.
export function modePreferenceKey(org,member){return typeof org==='string'&&org&&typeof member==='string'&&member?'kiosko:organization-mode:'+encodeURIComponent(org)+':'+encodeURIComponent(member):null}
export function readModePreference(store,org,member){try{const k=modePreferenceKey(org,member);const v=k?store.getItem(k):null;return organizationModes('owner').some(m=>m.id===v)?v:''}catch{return ''}}
export function writeModePreference(store,org,member,value){try{const k=modePreferenceKey(org,member);if(!k||!organizationModes('owner').some(m=>m.id===value))return false;store.setItem(k,value);return true}catch{return false}}
