// A bounded, customer-visible local copy, not an exhaustive legal data-subject export.
import {createHash} from 'node:crypto';
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function localPortalCopy(s,partyId){
 const party=s.parties.find(x=>x.id===partyId);
 if(!party||(s.partyLinks??[]).some(x=>x.sourceId===partyId&&x.status==='active'))throw Error('FORBIDDEN');
 const preferences=(s.marketingConsents??[]).filter(x=>x.partyId===partyId).map(({productId,granted,revision})=>({productId,granted,revision})).sort((a,b)=>a.productId.localeCompare(b.productId));
 const documents=s.documents.filter(d=>d.partyId===partyId&&['issued','accepted','declined'].includes(d.status)&&d.issuedDigest&&(s.portalShares??[]).some(x=>x.id===d.id&&x.version===d.version&&x.digest===d.issuedDigest&&x.active)).map(d=>({id:d.id,version:d.version,kind:d.kind,title:d.title,currency:d.currency,lines:d.lines.map(({label,quantity,unitMinor})=>({label,quantity,unitMinor})),totalMinor:d.totalMinor,status:d.status,issuedAt:d.issuedAt})).sort((a,b)=>a.id.localeCompare(b.id)||a.version-b.version);
 const data={schemaVersion:1,scope:'LOCAL_CUSTOMER_VISIBLE_PROFILE_PREFERENCES_SHARED_DOCUMENT_METADATA',customer:{id:party.id,name:party.name},marketingPreferences:preferences,documents};
 const body=canonical(data);
 if(Buffer.byteLength(body,'utf8')>131072)throw Error('DATA_UNAVAILABLE');
 return {data:JSON.parse(body),digest:createHash('sha256').update(body).digest('hex')};
}
