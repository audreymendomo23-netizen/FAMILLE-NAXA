// Pure catalogue comparison; no identity or availability decision on the client.
export const bookConditions=['new','very_good','good','acceptable','damaged'];
const ref=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
export function validateBookLot({items,wanted,catalogue,schoolId,yearId}={}){
 if(!ref(schoolId)||!ref(yearId)||!Array.isArray(items)||!items.length||items.length>40||!Array.isArray(wanted)||!wanted.length||wanted.length>40||!Array.isArray(catalogue)||catalogue.length>5000)return null;
 const valid=catalogue.filter(x=>x?.schoolId===schoolId&&x.yearId===yearId&&x.approved===true&&[x.id,x.edition,x.grade,x.subject].every(ref)&&typeof x.title==='string'&&x.title.length>0&&x.title.length<=200);
 const get=id=>{const rows=valid.filter(x=>x.id===id);return rows.length===1?rows[0]:null};
 const seen=new Set(),normalized=[];
 for(const x of items){const c=get(x?.catalogueId);if(!c||seen.has(c.id)||!bookConditions.includes(x.condition)||typeof x.missingPages!=='boolean'||typeof x.annotated!=='boolean'||x.missingPages&&x.condition!=='damaged')return null;
 seen.add(c.id);normalized.push({catalogueId:c.id,title:c.title,grade:c.grade,subject:c.subject,edition:c.edition,isbn:typeof c.isbn==='string'?c.isbn:null,condition:x.condition,missingPages:x.missingPages,annotated:x.annotated})}
 if(new Set(wanted).size!==wanted.length||wanted.some(x=>!get(x)))return null;
 return {items:normalized,wanted:[...wanted].sort()};
}
export function reciprocalBookLots(a,b){
 if(!a||!b||!Array.isArray(a.items)||!Array.isArray(b.items)||!Array.isArray(a.wanted)||!Array.isArray(b.wanted)||!a.items.length||!b.items.length)return false;
 const matches=(items,wanted)=>items.length===wanted.length&&new Set(items.map(x=>x.catalogueId)).size===items.length&&wanted.every(x=>items.some(y=>y.catalogueId===x));
 return matches(a.items,b.wanted)&&matches(b.items,a.wanted);
}
