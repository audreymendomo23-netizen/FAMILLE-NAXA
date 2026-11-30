// Only explicitly reviewed, dated NAXA vacancies are shown. An empty registry never implies an open role.
export const departments=[["engineering","Technologie et ingénierie"],["product","Produit et design"],["business","Développement commercial"],["support","Accompagnement client"],["operations","Opérations et administration"]];
export function approvedOpenings(registry,now=new Date()){
 if(registry?.version!==1||!Array.isArray(registry.openings))throw Error('Invalid careers registry');
 const ids=new Set();return registry.openings.filter(j=>{
 if(!j||typeof j.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(j.id)||ids.has(j.id))throw Error('Invalid or duplicate job identifier');ids.add(j.id);
 if(j.status!=='approved')return false;
 if(!departments.some(([id])=>id===j.department)||!['fr','en'].every(l=>typeof j.title?.[l]==='string'&&j.title[l].trim()&&typeof j.description?.[l]==='string'&&j.description[l].trim())||typeof j.location!=='string'||!j.location.trim()||typeof j.approvalReference!=='string'||!j.approvalReference.trim())throw Error('Incomplete approved job '+j.id);
 const from=Date.parse(j.publishedAt),to=Date.parse(j.closesAt);if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from)throw Error('Invalid job dates '+j.id);
 return from<=Number(now)&&Number(now)<to;
 });
}
export function filterOpenings(items,department,location){return items.filter(j=>(department==='all'||j.department===department)&&(location==='all'||j.location===location));}
