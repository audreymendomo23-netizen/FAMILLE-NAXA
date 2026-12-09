// CRM completion: multi-site, explicit relationships, controlled portfolio CSV and configuration preview.
// Never links financial identities or changes access through a relationship/import.
import {activeParty} from './business-extension.mjs';
import {partyAccess} from './portfolio-reference.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const active=(s,x)=>s.parties.some(p=>p.id===x)&&!(s.partyLinks??[]).some(l=>l.sourceId===x&&l.status==='active');
export const crmCompletionKinds=['relationship-catalogue'];
export function validateCrmCompletion(kind,v){
 need(kind==='relationship-catalogue'&&exact(v,['siteKinds','relationKinds'])&&[v.siteKinds,v.relationKinds].every(x=>Array.isArray(x)&&x.length>=1&&x.length<=32));
 for(const rows of [v.siteKinds,v.relationKinds]){const seen=new Set();for(const x of rows){need(exact(x,['id','label'])&&id(x.id)&&!seen.has(x.id)&&txt(x.label,120));seen.add(x.id)}}
}
export function siteRelationCommand(s,ctx,a,d,p){
 activeParty(s,d.partyId);
 if(a==='site-save'){
  need(exact(d,['id','partyId','policyId','version','kindId','label','address','expectedRevision','active'])&&id(d.id)&&p.value.siteKinds.some(x=>x.id===d.kindId)&&txt(d.label,120)&&txt(d.address,500)&&uint(d.expectedRevision)&&d.expectedRevision<Number.MAX_SAFE_INTEGER&&typeof d.active==='boolean');
  const rows=s.partySites??=[];let row=rows.find(x=>x.id===d.id);need(!row||row.partyId===d.partyId,'FORBIDDEN');need((row?.revision??0)===d.expectedRevision,'STALE_REVISION');
  if(!row){need(d.active);row={id:d.id,partyId:d.partyId,revision:0,history:[]};rows.push(row)}
  row.history.push({at:ctx.now,actorId:ctx.actorId,previous:row.revision?{kindId:row.kindId,label:row.label,address:row.address,active:row.active}:null});
  Object.assign(row,{kindId:d.kindId,label:d.label,address:d.address,active:d.active,policyId:p.id,version:p.version,revision:row.revision+1});return {status:'UPDATED',id:row.id,revision:row.revision};
 }
 need(exact(d,['id','partyId','relatedPartyId','policyId','version','kindId','expectedRevision','active','reason'])&&[d.id,d.relatedPartyId].every(id)&&d.partyId!==d.relatedPartyId&&p.value.relationKinds.some(x=>x.id===d.kindId)&&uint(d.expectedRevision)&&d.expectedRevision<Number.MAX_SAFE_INTEGER&&typeof d.active==='boolean'&&txt(d.reason,500));
 activeParty(s,d.relatedPartyId);need(partyAccess(s,ctx,d.relatedPartyId,'crm'),'FORBIDDEN');
 const rows=s.partyRelations??=[];let row=rows.find(x=>x.id===d.id);need(!row||row.partyId===d.partyId&&row.relatedPartyId===d.relatedPartyId,'FORBIDDEN');
 need((row?.revision??0)===d.expectedRevision,'STALE_REVISION');
 if(d.active)need(!rows.some(x=>x.id!==d.id&&x.partyId===d.partyId&&x.relatedPartyId===d.relatedPartyId&&x.kindId===d.kindId&&x.active),'ALREADY_EXISTS');
 if(!row){need(d.active);row={id:d.id,partyId:d.partyId,relatedPartyId:d.relatedPartyId,revision:0,history:[]};rows.push(row)}
 row.history.push({at:ctx.now,actorId:ctx.actorId,reason:d.reason,previous:row.revision?{kindId:row.kindId,active:row.active}:null});
 Object.assign(row,{kindId:d.kindId,active:d.active,policyId:p.id,version:p.version,revision:row.revision+1});return {status:'UPDATED',id:row.id,revision:row.revision};
}
export function crmCompletionView(s,ctx,allowed){
 return {partySites:(s.partySites??[]).filter(x=>active(s,x.partyId)&&allowed(x.partyId,'crm')),partyRelations:(s.partyRelations??[]).filter(x=>active(s,x.partyId)&&active(s,x.relatedPartyId)&&allowed(x.partyId,'crm')&&allowed(x.relatedPartyId,'crm'))};
}
const headers=['id','kind','name','sourceRef'];
function parseCsv(input){
 need(typeof input==='string'&&input.length<=65536);
 const rows=[];let row=[],field='',quoted=false,closed=false;
 const push=()=>{row.push(field);field='';closed=false};
 const end=()=>{push();rows.push(row);row=[];need(rows.length<=101)};
 for(let i=0;i<input.length;i++){const c=input[i];if(quoted){if(c==='"'){if(input[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
 if(c===',' ){push();continue}
 if(c==='\n'||c==='\r'){if(c==='\r'){need(input[i+1]==='\n');i++}end();continue}
 if(c==='"'){need(!field&&!closed);quoted=true;continue}
 need(!closed);field+=c;
 }
 need(!quoted);if(row.length||field||closed)end();
 need(rows.length>=2&&rows[0].length===headers.length&&headers.every((x,i)=>x===rows[0][i]));
 return rows.slice(1).map(x=>{need(x.length===4);return {id:x[0],kind:x[1],name:x[2],sourceRef:x[3]||null}});
}
const safeCell=x=>{let t=String(x??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
export function importPortfolio(s,ctx,d){
 need(exact(d,['csv'])&&ctx.accessMode==='scoped','FORBIDDEN');const rows=parseCsv(d.csv),ids=new Set(s.parties.map(x=>x.id)),sources=new Set(s.parties.map(x=>x.sourceRef).filter(Boolean));
 for(const p of rows){need(id(p.id)&&['person','organization'].includes(p.kind)&&txt(p.name,200)&&!/[\u0000-\u001f]/.test(p.name)&&(p.sourceRef===null||id(p.sourceRef)));need(!ids.has(p.id)&&(!p.sourceRef||!sources.has(p.sourceRef)),'ALREADY_EXISTS');ids.add(p.id);if(p.sourceRef)sources.add(p.sourceRef)}
 for(const p of rows){s.parties.push({...p,createdAt:ctx.now,createdBy:ctx.actorId,notes:[]});(s.portfolio??=[]).push({partyId:p.id,ownerId:ctx.actorId,sharedWith:[],revision:1,history:[{action:'created',by:ctx.actorId,at:ctx.now,revision:1}]})}
 return {status:'CREATED',count:rows.length};
}
export function exportPortfolio(s,ctx,d){
 need(exact(d,['afterId','limit'])&&(d.afterId===null||id(d.afterId))&&uint(d.limit)&&d.limit>=1&&d.limit<=100);
 const rows=s.parties.filter(x=>active(s,x.id)&&partyAccess(s,ctx,x.id,'crm')&&(d.afterId===null||x.id>d.afterId)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).slice(0,d.limit+1);
 const visible=rows.slice(0,d.limit);return {status:'OK',count:visible.length,nextAfterId:rows.length>d.limit?visible.at(-1).id:null,csv:[headers,...visible.map(x=>headers.map(k=>x[k]??''))].map(x=>x.map(safeCell).join(',')).join('\r\n')+'\r\n'};
}
export function checkImportReplay(s,ctx,d){
 need(ctx.accessMode==='scoped','FORBIDDEN');const rows=parseCsv(d.csv);
 // Existing rows may be replayed only while the importing owner still has authority over them.
 for(const p of rows)if(s.parties.some(x=>x.id===p.id))need((s.portfolio??[]).some(x=>x.partyId===p.id&&x.ownerId===ctx.actorId)&&active(s,p.id),'FORBIDDEN');
}
export function configurationPreview(s,ctx,d,validate){
 need(exact(d,['id','version'])&&id(d.id)&&uint(d.version)&&ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)),'FORBIDDEN');
 const p=s.policies.find(x=>x.id===d.id&&x.version===d.version);need(p&&p.status==='draft','CONFIGURATION_REQUIRED');validate(p.kind,p.value);
 const prior=s.policies.filter(x=>x.id===p.id&&x.status==='published').sort((a,b)=>b.version-a.version)[0];
 const keys=[...new Set([...Object.keys(prior?.value??{}),...Object.keys(p.value)])].sort();
 return {status:'OK',classification:'SCHEMA_DIFF_ONLY_NO_EFFECT_SIMULATION',id:p.id,version:p.version,previousVersion:prior?.version??null,changes:keys.filter(k=>JSON.stringify(prior?.value?.[k])!==JSON.stringify(p.value[k])).map(k=>({key:k,before:prior?.value?.[k]??null,after:p.value[k]??null})),requiresIndependentApproval:true};
}
