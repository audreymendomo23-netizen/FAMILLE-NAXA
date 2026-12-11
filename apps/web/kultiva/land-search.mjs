// Public land search only. No location sharing, authentication or private owner fields.
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function landSearchCriteria(p){
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['city','maxRent','offset','consent'].includes(k))||p.consent!==true||!text(p.city,120)||!Number.isSafeInteger(p.offset)||p.offset<0||p.offset>999980||p.offset%20!==0||p.maxRent!==null&&(!Number.isSafeInteger(p.maxRent)||p.maxRent<=0||p.maxRent>1000000000))return null;
 return {property_type:'terrain',city:p.city.trim(),limit:20,offset:p.offset,...(p.maxRent===null?{}:{max_rent:p.maxRent})};
}
export function projectTerrain(data,offset){
 if(!data||!Array.isArray(data.rows)||data.rows.length>20||typeof data.has_more!=='boolean'||(data.has_more?data.next_offset!==offset+20:data.next_offset!==null))throw Error('INVALID_LAND_RESULT');
 const ids=new Set();
 const rows=data.rows.map(r=>{
  if(!r||r.property_type!=='terrain'||r.availability!=='available'||!uuid(r.id)||ids.has(r.id)||!text(r.title,240)||!text(r.city,120)||!Number.isSafeInteger(r.rent)||r.rent<0||r.rent>1000000000||!Number.isSafeInteger(r.revision)||r.revision<1)throw Error('INVALID_LAND_RESULT');
  ids.add(r.id);return {id:r.id,title:r.title.trim(),city:r.city.trim(),rent:r.rent,revision:r.revision,property_type:'terrain'};
 });
 return {rows,has_more:data.has_more,next_offset:data.next_offset};
}
export async function findTerrain(criteria,fetcher=fetch){
 if(!landSearchCriteria(criteria))throw Error('INVALID_LAND_CRITERIA');
 const r=await fetcher('/land-search',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(criteria)});
 if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('LAND_SOURCE_UNAVAILABLE');
 const d=await r.json();if(d.source!=='loyable'||d.status!=='public_search'||d.agriculturalSuitabilityVerified!==false)throw Error('INVALID_LAND_SOURCE');
 return projectTerrain({...d,rows:d.rows.map(x=>({...x,availability:'available'}))},criteria.offset);
}
