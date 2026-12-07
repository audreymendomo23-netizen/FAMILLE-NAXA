// B9.1 cockpit read model: consume the qualified preview API; no second calculation engine.
// The metric catalog is supplied by the trusted product configuration, not hardcoded business targets.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const uint=v=>typeof v==='string'&&/^\d{1,40}$/.test(v);
const types=['target','commission','score','lifecycle'];
const scopes=['organizationId','unitId','assignmentId','productId','territoryId','segmentId'];
function checkCatalog(catalog){
 if(!Array.isArray(catalog)||!catalog.length||catalog.length>32)throw Error('INVALID_CATALOG');
 const seen=new Set();
 for(const m of catalog){
  if(!object(m)||Object.keys(m).length!==5||!id(m.id)||seen.has(m.id)||typeof m.label!=='string'||!m.label.trim()||m.label.length>120||!types.includes(m.type)||!id(m.subjectId)||!object(m.scope)||!Object.entries(m.scope).every(([k,v])=>scopes.includes(k)&&id(v)))throw Error('INVALID_CATALOG');
  seen.add(m.id);
 }
}
export function createPreviewTransport({tenantId,getToken,fetcher=globalThis.fetch}){
 if(!id(tenantId)||typeof getToken!=='function'||typeof fetcher!=='function')throw Error('INVALID_TRANSPORT');
 return async body=>{
  const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))return {code:401};
  const r=await fetcher('/v1/tenants/'+encodeURIComponent(tenantId)+'/calculations/preview',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(r.status!==200)return {code:r.status};
  return {code:200,body:await r.json()};
 };
}
function normalize(type,r){
 if(r?.code===401||r?.code===403)return {status:'FORBIDDEN'};
 if(r?.code!==200||!object(r.body))return {status:'SERVICE_UNAVAILABLE'};
 const b=r.body;
 if(['DATA_UNAVAILABLE','CONFIGURATION_REQUIRED','NOT_APPLICABLE'].includes(b.status))return {status:b.status};
 if(b.status!=='PREVIEW'||!id(b.policyId)||!Number.isSafeInteger(b.policyVersion)||b.policyVersion<1||b.calculation?.status!=='OK')return {status:'SERVICE_UNAVAILABLE'};
 const c=b.calculation;let value;
 if(type==='target'&&(uint(c.achievementBps)||c.achievementBps===null)&&typeof c.met==='boolean'&&Number.isSafeInteger(c.remaining)&&c.remaining>=0)value={achievementBps:c.achievementBps,met:c.met,remaining:c.remaining};
 if(type==='commission'&&uint(c.amountMinor)&&typeof c.currency==='string'&&/^[A-Z]{3}$/.test(c.currency))value={amountMinor:c.amountMinor,currency:c.currency};
 if(type==='score'&&uint(c.scoreBps))value={scoreBps:c.scoreBps};
 if(type==='lifecycle'&&['active','dormant','inactive'].includes(c.state)&&Number.isSafeInteger(c.elapsedDays)&&c.elapsedDays>=0)value={state:c.state,elapsedDays:c.elapsedDays};
 return value?{status:'OK',value,policyId:b.policyId,policyVersion:b.policyVersion}:{status:'SERVICE_UNAVAILABLE'};
}
export async function loadCockpit({catalog,asOf,preview}){
 checkCatalog(catalog);if(!iso(asOf)||typeof preview!=='function')throw Error('INVALID_COCKPIT_CONTEXT');
 const rows=await Promise.all(catalog.map(async m=>{
  let result;try{result=normalize(m.type,await preview({type:m.type,scope:m.scope,subjectId:m.subjectId,asOf}));}catch{result={status:'SERVICE_UNAVAILABLE'};}
  return {id:m.id,label:m.label,type:m.type,subjectId:m.subjectId,scope:{...m.scope},...result};
 }));
 // Never represent independent reads as one atomic data snapshot or aggregate ratios.
 return {asOf,consistency:'INDEPENDENT_PREVIEWS',status:rows.every(r=>r.status==='OK')?'OK':'PARTIAL',rows};
}
const pct=bps=>{if(bps===null)return 'Non applicable';const s=bps.padStart(3,'0');return s.slice(0,-2)+','+s.slice(-2)+' %';};
const statusLabels={FORBIDDEN:'Accès non autorisé',DATA_UNAVAILABLE:'Données indisponibles',CONFIGURATION_REQUIRED:'Configuration requise',NOT_APPLICABLE:'Non applicable',SERVICE_UNAVAILABLE:'Service indisponible'};
export function describeMetric(row){
 if(row.status!=='OK')return statusLabels[row.status]??'Service indisponible';
 if(row.type==='target')return pct(row.value.achievementBps);
 if(row.type==='commission')return row.value.amountMinor+' unités mineures '+row.value.currency;
 if(row.type==='score')return pct(row.value.scoreBps);
 if(row.type==='lifecycle')return {active:'Actif',dormant:'Dormant',inactive:'Inactif'}[row.value.state];
 return 'Service indisponible';
}
