// D01-C/F: configured matrix observations, contractual forecast, consented activity and reusable drafts.
import {organizationAt} from './organization-contract.mjs';
import {partyAccess} from './portfolio-reference.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const config=ctx=>ctx.accessMode==='scoped'&&ctx.capabilities.some(x=>['config-author','config-approve'].includes(x));
const active=(s,partyId)=>!((s.partyLinks??[]).some(x=>x.sourceId===partyId&&x.status==='active'));
export const completionD01Kinds=['organization-matrix'];
export function validateD01(kind,v){
 need(kind==='organization-matrix'&&exact(v,['assignmentsId','assignmentsVersion','links'])&&id(v.assignmentsId)&&uint(v.assignmentsVersion)&&v.assignmentsVersion>0&&Array.isArray(v.links)&&v.links.length>0&&v.links.length<=200);
 const seen=new Set();
 for(const x of v.links){need(exact(x,['id','actorId','unitId','start','end','weightBps'])&&[x.id,x.actorId,x.unitId].every(id)&&!seen.has(x.id)&&iso(x.start)&&(x.end===null||iso(x.end)&&x.start<x.end)&&uint(x.weightBps)&&x.weightBps>0&&x.weightBps<10000);seen.add(x.id)}
 for(const x of v.links){const concurrent=v.links.filter(y=>y.actorId===x.actorId&&y.start<=x.start&&(y.end===null||x.start<y.end));need(concurrent.reduce((a,y)=>a+y.weightBps,0)<10000&&new Set(concurrent.map(y=>y.unitId)).size===concurrent.length)}
}
export function matrixRead(s,ctx,d,p){
 need(config(ctx),'FORBIDDEN');need(exact(d,['policyId','version','asOf'])&&iso(d.asOf)&&d.asOf<=ctx.now);
 const v=p.value,a=s.policies.find(x=>x.id===v.assignmentsId&&x.version===v.assignmentsVersion&&x.kind==='organization-assignments'&&x.status==='published');
 need(a&&!s.policies.some(x=>x.id===a.id&&x.kind===a.kind&&x.status==='published'&&x.version>a.version),'CONFIGURATION_REQUIRED');
 const {nodes,assignments}=organizationAt(s,ctx,a,d.asOf);
 need(v.links.every(x=>nodes.has(x.unitId)),'CONFIGURATION_REQUIRED');
 const links=v.links.filter(x=>x.start<=d.asOf&&(x.end===null||d.asOf<x.end));
 need(links.every(x=>assignments.some(y=>y.actorId===x.actorId&&y.unitId!==x.unitId)),'CONFIGURATION_REQUIRED');
 return {status:'OK',classification:'MATRIX_REPORTING_CONFIGURATION_NO_IAM_GRANT',asOf:d.asOf,policyId:p.id,version:p.version,rows:assignments.map(x=>{const secondary=links.filter(y=>y.actorId===x.actorId).map(({unitId,weightBps})=>({unitId,weightBps}));return {actorId:x.actorId,profile:x.profile,primary:{unitId:x.unitId,weightBps:10000-secondary.reduce((a,y)=>a+y.weightBps,0)},secondary}})};
}
export function contractRevenue(s,ctx,d){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('documents'),'FORBIDDEN');
 need(exact(d,['from','until','currency'])&&iso(d.from)&&iso(d.until)&&d.from<d.until&&Date.parse(d.until)-Date.parse(d.from)<=366*86400000&&typeof d.currency==='string'&&/^[A-Z]{3}$/.test(d.currency));
 const groups=new Map(),seen=new Set();let count=0;
 for(const schedule of s.contractSchedules??[]){
  if(schedule.currency!==d.currency||!active(s,schedule.partyId)||!partyAccess(s,ctx,schedule.partyId,'documents'))continue;
  const doc=s.documents.find(x=>x.id===schedule.documentId&&x.version===schedule.documentVersion&&x.partyId===schedule.partyId);
  if(!doc||doc.kind!=='contract'||doc.status!=='issued'||doc.issuedDigest!==schedule.issuedDigest)continue;
  for(const x of schedule.occurrences){if(x.at<d.from||x.at>=d.until)continue;
   need(iso(x.at)&&typeof x.amountMinor==='string'&&/^(0|[1-9]\d{0,39})$/.test(x.amountMinor),'DATA_UNAVAILABLE');
   const key=JSON.stringify([doc.id,doc.version,x.at]);need(!seen.has(key),'DATA_UNAVAILABLE');seen.add(key);
   const month=x.at.slice(0,7);groups.set(month,(groups.get(month)??0n)+BigInt(x.amountMinor));count++;
  }
 }
 return {status:'OK',classification:'CONTRACTUAL_DUE_FORECAST_NOT_MRR_ARR_INVOICE_OR_PAYMENT',currency:d.currency,from:d.from,until:d.until,occurrences:count,totalMinor:[...groups.values()].reduce((a,x)=>a+x,0n).toString(),months:[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([month,value])=>({month,amountMinor:value.toString()}))};
}
export function marketingMetrics(s,ctx,d,p){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('crm'),'FORBIDDEN');
 need(exact(d,['policyId','version','from','until'])&&iso(d.from)&&iso(d.until)&&d.from<d.until&&d.until<=ctx.now&&Date.parse(d.until)-Date.parse(d.from)<=366*86400000);
 const rows=(s.marketingActions??[]).filter(x=>x.policyId===p.id&&x.version===p.version&&x.at>=d.from&&x.at<d.until&&active(s,x.partyId)&&partyAccess(s,ctx,x.partyId,'crm'));
 let open=0,completed=0,cancelled=0,withdrawn=0,unavailable=0;
 for(const x of rows){const t=(s.crmTasks??[]).find(y=>y.id===x.taskId&&y.partyId===x.partyId);if(!t)unavailable++;else if(t.status==='open')open++;else if(t.status==='completed')completed++;else if(t.status==='cancelled')cancelled++;else unavailable++;
  if(!(s.marketingConsents??[]).some(y=>y.partyId===x.partyId&&y.productId===p.value.productId&&y.granted))withdrawn++;
 }
 return {status:'OK',classification:'INTERNAL_ACTIVITY_NOT_CAMPAIGN_DELIVERY_OR_ROI',policyId:p.id,version:p.version,from:d.from,until:d.until,staged:rows.length,open,completed,cancelled,withdrawn,unavailable};
}
const portable=new Set(['crm-catalogue','territory-routing','relationship-catalogue','duplicate-detection','contract-recurrence','quote-tax','formula-studio','support-knowledge','organization-plan','organization-assignments','organization-matrix','capacity-allocation','temporal-capacity','invoice-source','ticket-survey','interaction-catalogue','product-catalogue']);
export function exportConfiguration(s,ctx,d){
 need(config(ctx),'FORBIDDEN');need(exact(d,['ids'])&&Array.isArray(d.ids)&&d.ids.length>0&&d.ids.length<=32&&d.ids.every(id)&&new Set(d.ids).size===d.ids.length);
 const policies=d.ids.map(id=>{const p=s.policies.filter(x=>x.id===id&&x.status==='published').sort((a,b)=>b.version-a.version)[0];need(p&&portable.has(p.kind),'CONFIGURATION_REQUIRED');return {id:p.id,kind:p.kind,sourceVersion:p.version,value:structuredClone(p.value)}});
 return {status:'OK',classification:'CONFIGURATION_BUNDLE_DRAFT_IMPORT_ONLY',bundle:{schemaVersion:1,policies}};
}
export function importConfiguration(s,ctx,d,validate){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('config-author'),'FORBIDDEN');
 need(exact(d,['bundle'])&&exact(d.bundle,['schemaVersion','policies'])&&d.bundle.schemaVersion===1&&Array.isArray(d.bundle.policies)&&d.bundle.policies.length>0&&d.bundle.policies.length<=32);
 const seen=new Set(),drafts=[];
 for(const x of d.bundle.policies){need(exact(x,['id','kind','sourceVersion','value'])&&id(x.id)&&portable.has(x.kind)&&uint(x.sourceVersion)&&x.sourceVersion>0&&!seen.has(x.id));seen.add(x.id);need(!s.policies.some(y=>y.id===x.id),'ALREADY_EXISTS');validate(x.kind,x.value);drafts.push({id:x.id,kind:x.kind,version:1,value:structuredClone(x.value),status:'draft',author:ctx.actorId,createdAt:ctx.now,importedSourceVersion:x.sourceVersion})}
 s.policies.push(...drafts);return {status:'DRAFT',count:drafts.length,classification:'INDEPENDENT_PUBLICATION_REQUIRED'};
}

export function checkImportedDependencies(s,p){
 if(!Object.hasOwn(p,'importedSourceVersion'))return;
 const v=p.value,refs=[];
 if(p.kind==='quote-tax')refs.push(['product-catalogue',v.catalogueId,v.catalogueVersion]);
 if(p.kind==='organization-assignments')refs.push(['organization-plan',v.planId,v.planVersion]);
 if(['organization-matrix','capacity-allocation','temporal-capacity'].includes(p.kind))refs.push(['organization-assignments',v.assignmentsId,v.assignmentsVersion]);
 for(const [kind,id,version] of refs){
  const dep=s.policies.find(x=>x.kind===kind&&x.id===id&&x.version===version&&x.status==='published');
  need(dep&&!s.policies.some(x=>x.kind===kind&&x.id===id&&x.version>version&&x.status==='published'),'CONFIGURATION_REQUIRED');
 }
}
