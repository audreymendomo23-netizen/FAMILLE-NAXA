// Scoped duplicate candidate detection; no automatic merge, raw contact values or global disclosure.
import {partyAccess} from './portfolio-reference.mjs';
import {activeParty} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const norm=x=>String(x??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const duplicateKinds=['duplicate-detection'];
export function validateDuplicates(kind,v){need(kind==='duplicate-detection'&&exact(v,['nameWeight','emailWeight','phoneWeight','threshold','limit'])&&[v.nameWeight,v.emailWeight,v.phoneWeight,v.threshold].every(x=>Number.isSafeInteger(x)&&x>=1&&x<=10000)&&v.nameWeight+v.emailWeight+v.phoneWeight===10000&&Number.isSafeInteger(v.limit)&&v.limit>=1&&v.limit<=100)}
export function duplicateCandidates(s,ctx,d,p){
 need(exact(d,['partyId','policyId','version','afterId'])&&id(d.partyId)&&(d.afterId===null||id(d.afterId)));
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('crm')&&partyAccess(s,ctx,d.partyId,'crm'),'FORBIDDEN');
 const a=activeParty(s,d.partyId),v=p.value,active=x=>!(s.partyLinks??[]).some(l=>l.sourceId===x.id&&l.status==='active');
 const contacts=new Map();for(const x of s.contacts){if(!contacts.has(x.partyId))contacts.set(x.partyId,[]);contacts.get(x.partyId).push(x)}
 const source=contacts.get(a.id)??[],emails=new Set(source.map(x=>x.email?.trim().toLowerCase()).filter(Boolean)),phones=new Set(source.map(x=>x.phone).filter(Boolean));
 const rows=[];
 for(const b of s.parties){if(b.id===a.id||b.kind!==a.kind||!active(b)||!partyAccess(s,ctx,b.id,'crm')||d.afterId!==null&&b.id<=d.afterId)continue;
  const other=contacts.get(b.id)??[],reasons=[];let score=0;
  if(norm(a.name)&&norm(a.name)===norm(b.name)){reasons.push('name');score+=v.nameWeight}
  if(other.some(x=>x.email&&emails.has(x.email.trim().toLowerCase()))){reasons.push('email');score+=v.emailWeight}
  if(other.some(x=>x.phone&&phones.has(x.phone))){reasons.push('phone');score+=v.phoneWeight}
  if(score>=v.threshold)rows.push({partyId:b.id,name:b.name,scoreBps:score,reasons});
 }
 rows.sort((a,b)=>a.partyId<b.partyId?-1:a.partyId>b.partyId?1:0);
 return {status:'OK',classification:'DUPLICATE_CANDIDATES_REVIEW_ONLY',policyId:p.id,version:p.version,items:rows.slice(0,v.limit),nextAfterId:rows.length>v.limit?rows[v.limit-1].partyId:null};
}
