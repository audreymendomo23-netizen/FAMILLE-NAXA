// B9.4/B4.7: product comparison on the already-qualified cascade, no second aggregation.
// A published portfolio determines scope; the underlying cascade enforces every subject grant.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const uint=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,39})$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
export function validateProductReview(v){
 if(!exact(v,['profile','rootId','products'])||!['commercial','supervisor','manager','director'].includes(v.profile)||!id(v.rootId)||!Array.isArray(v.products)||!v.products.length||v.products.length>32||!v.products.every(id)||new Set(v.products).size!==v.products.length)throw Error('INVALID_CONFIGURATION');
}
export async function readProductReview({configuration,asOf,actorId,read,specialized=false}){
 validateProductReview(configuration);if(!iso(asOf)||!id(actorId)||typeof read!=='function')throw Error('INVALID_INPUT');
 const {profile,rootId,products}=configuration,rows=[];let excluded=0;
 for(const productId of products){
  let r;try{r=await read({rootId,productId,asOf})}catch{r={status:'SERVICE_UNAVAILABLE'}}
  if(['FORBIDDEN','FORBIDDEN_OR_UNCONFIGURED'].includes(r?.status)){excluded++;continue}
  if(r?.status!=='OK'){rows.push({productId,status:['DATA_UNAVAILABLE','CONFIGURATION_REQUIRED','ALLOCATION_MISMATCH'].includes(r?.status)?r.status:'SERVICE_UNAVAILABLE'});continue}
  if(r.rootId!==rootId||r.asOf!==asOf||!iso(r.periodStart)||!iso(r.periodEnd)||!iso(r.knownAt)||!['net_count','net_minor'].includes(r.metric)||!/^[A-Z]{3}$/.test(r.currency)||!Array.isArray(r.rows)||r.consistency!=='REPEATABLE_READ'){rows.push({productId,status:'SERVICE_UNAVAILABLE'});continue}
  // Personal profile sees only its own assignment; no collective totals or peer drill-down.
  const row=profile==='commercial'?r.rows.find(x=>x.kind==='personal'&&x.id===actorId):r.rows.find(x=>x.kind==='unit'&&x.id===rootId);
  if(!row){excluded++;continue}
  if(!uint(row.target)||!uint(row.actual)||!id(row.coverageId)){rows.push({productId,status:'SERVICE_UNAVAILABLE'});continue}
  const personal=r.rows.find(x=>x.kind==='personal'&&x.id===actorId);
  const personalSummary=personal&&uint(personal.target)&&uint(personal.actual)?{target:personal.target,actual:personal.actual}:null;
  const children=profile==='commercial'?[]:r.rows.filter(x=>x.parentId===rootId&&x.kind==='unit'&&uint(x.target)&&uint(x.actual)).map(x=>({id:x.id,target:x.target,actual:x.actual}));
  const progress=x=>({target:x.target,actual:x.actual,remaining:(BigInt(x.target)>BigInt(x.actual)?BigInt(x.target)-BigInt(x.actual):0n).toString(),achievementBps:x.calculation?.result?.achievementBps??null});
  const detail=specialized?{
   kind:{commercial:'PERSONAL',supervisor:'TEAM_MEMBERS',manager:'UNITS',director:'STRATEGIC_UNITS'}[profile],
   progress:progress(row),
   // Supervisor sees direct assignments; manager and director see unit aggregates, not individual peers.
   members:profile==='supervisor'?r.rows.filter(x=>x.kind==='personal'&&x.parentId===rootId&&uint(x.target)&&uint(x.actual)).map(x=>({id:x.id,...progress(x)})):[],
   units:['manager','director'].includes(profile)?r.rows.filter(x=>x.kind==='unit'&&x.parentId===rootId&&uint(x.target)&&uint(x.actual)).map(x=>({id:x.id,...progress(x)})):[],
   own:profile!=='commercial'&&personal&&uint(personal.target)&&uint(personal.actual)?progress(personal):null
  }:undefined;
  rows.push({productId,status:'OK',...(specialized?{detail}:{}),scope:profile==='commercial'?'PERSONAL':'COLLECTIVE',target:row.target,actual:row.actual,metric:r.metric,currency:r.currency,periodStart:r.periodStart,periodEnd:r.periodEnd,knownAt:r.knownAt,coverageId:row.coverageId,personal:personalSummary,children:specialized?[]:children});
 }
 const valid=rows.filter(x=>x.status==='OK');
 const comparable=valid.length>0&&valid.every(x=>x.metric===valid[0].metric&&x.currency===valid[0].currency&&x.periodStart===valid[0].periodStart&&x.periodEnd===valid[0].periodEnd&&x.knownAt===valid[0].knownAt);
 return {status:excluded||rows.some(x=>x.status!=='OK')?'PARTIAL':'OK',profile,asOf,consistency:'INDEPENDENT_PRODUCT_CASCADES',comparable,excludedCount:excluded,rows};
}
