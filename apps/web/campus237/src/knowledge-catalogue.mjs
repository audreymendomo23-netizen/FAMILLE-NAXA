import {knowledgeAccess} from './knowledge-access.mjs';
// §17: catalogue filtering with reuse of knowledgeAccess, no direct media links.
export function knowledgeCatalogueCore({resources,criteria,actor,now}={},access){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 const fields=['section','cycle','level','subject','chapter','language','type','year'];
 if(!Array.isArray(resources)||!criteria||Object.keys(criteria).some(k=>!fields.includes(k))||Object.values(criteria).some(v=>!id(v))||typeof access!=='function')return fail('INVALID_FILTER');
 const seen=new Set(),items=[];
 for(const r of resources){if(!r||!id(r.id)||seen.has(r.id))return fail('INVALID_RESOURCE');seen.add(r.id);if(access({resource:r,actor,action:'read',now}).status!=='eligible_for_server_access')continue;if(!id(r.title)||fields.some(k=>r[k]!=null&&!id(r[k])))return fail('INVALID_METADATA');if(!Object.keys(criteria).every(k=>r[k]===criteria[k]))continue;items.push({id:r.id,title:r.title,...Object.fromEntries(fields.map(k=>[k,r[k]??null])),sourceRef:r.sourceRef,downloadAllowed:access({resource:r,actor,action:'download',now}).status==='eligible_for_server_access',priceXaf:0})}
 return {status:'calculated',items,containsDirectAssetLinks:false};
}

export const knowledgeCatalogue=input=>knowledgeCatalogueCore(input,knowledgeAccess);
