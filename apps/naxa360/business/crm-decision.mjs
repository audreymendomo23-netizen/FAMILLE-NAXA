// CRM-02/06 and ORG-01/06: declared qualification and bounded territory routing.
// No geolocation inference, automatic financial facts, or source-prospect linkage.
import {calculate,validatePolicy} from '../domain/domain.mjs';
import {activeParty} from './business-extension.mjs';
import {changePortfolio} from './portfolio-reference.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const policy=(tenantId,p)=>({tenantId,policyId:p.id,version:p.version,type:'score',scope:{},priority:0,validFrom:p.publishedAt,validTo:null,status:'published',payload:{weights:p.value.weights}});
export function validateQualification(v){
 need(exact(v,['weights','bands'])&&v.weights&&typeof v.weights==='object'&&!Array.isArray(v.weights)&&Object.keys(v.weights).length<=32&&Object.entries(v.weights).every(([k,w])=>id(k)&&uint(w)&&w>0&&w<=10000));
 try{validatePolicy(policy('validation',{id:'validation',version:1,publishedAt:'2026-01-01T00:00:00.000Z',value:v}));}catch{throw Error('INVALID_INPUT')}
 need(Array.isArray(v.bands)&&v.bands.length>0&&v.bands.length<=32);
 let last=-1;const seen=new Set();for(const b of v.bands){need(exact(b,['minBps','segmentId'])&&uint(b.minBps)&&b.minBps<=10000&&b.minBps>last&&id(b.segmentId)&&!seen.has(b.segmentId));last=b.minBps;seen.add(b.segmentId)}need(v.bands[0].minBps===0);
}
export function validateTerritories(v){
 need((exact(v,['territories'])||exact(v,['territories','strategy','responseMinutes','maxPortfolio']))&&(!Object.hasOwn(v,'strategy')||['least-load','round-robin'].includes(v.strategy)&&uint(v.responseMinutes)&&v.responseMinutes>0&&v.responseMinutes<=525600&&uint(v.maxPortfolio)&&v.maxPortfolio>0&&v.maxPortfolio<=100000)&&Array.isArray(v.territories)&&v.territories.length>0&&v.territories.length<=100);
 const seen=new Set();for(const t of v.territories){need(exact(t,['id','label','owners'])&&id(t.id)&&!seen.has(t.id)&&txt(t.label,120)&&Array.isArray(t.owners)&&t.owners.length>0&&t.owners.length<=100&&t.owners.every(id)&&new Set(t.owners).size===t.owners.length);seen.add(t.id)}
}
export function qualifyParty(s,ctx,d,p){
 need(exact(d,['id','partyId','policyId','version','scoresBps','evidenceRef'])&&[d.id,d.partyId,d.policyId,d.evidenceRef].every(id)&&uint(d.version));
 activeParty(s,d.partyId);need(ctx.now>=p.publishedAt,'CONFIGURATION_REQUIRED');
 let result;try{result=calculate(policy(ctx.tenantId,p),{scoresBps:d.scoresBps});}catch{throw Error('INVALID_INPUT')}
 need(result.status==='OK','DATA_UNAVAILABLE');const score=Number(result.scoreBps),band=p.value.bands.filter(b=>b.minBps<=score).at(-1);
 const rows=s.qualifications??=[];need(!rows.some(x=>x.id===d.id),'ALREADY_EXISTS');
 const row={...d,scoreBps:result.scoreBps,recommendedSegmentId:band.segmentId,classification:'DECLARED_ASSESSMENT',assessedBy:ctx.actorId,assessedAt:ctx.now};rows.push(row);
 return {status:'RECORDED',id:d.id,scoreBps:row.scoreBps,recommendedSegmentId:row.recommendedSegmentId,classification:row.classification};
}
export function routeTerritory(s,ctx,d,p){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('portfolio-admin')&&ctx.capabilities.includes('crm'),'FORBIDDEN');
 need(exact(d,['partyId','policyId','version','territoryId','expectedRevision','reason'])&&[d.partyId,d.policyId,d.territoryId].every(id)&&uint(d.version)&&uint(d.expectedRevision)&&txt(d.reason,500));
 activeParty(s,d.partyId);need(ctx.now>=p.publishedAt,'CONFIGURATION_REQUIRED');
 const t=p.value.territories.find(x=>x.id===d.territoryId);need(t,'CONFIGURATION_REQUIRED');
 const current=(s.portfolio??[]).find(x=>x.partyId===d.partyId);
 need((current?.revision??0)===d.expectedRevision&&d.expectedRevision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');
 const candidates=t.owners.filter(x=>Array.isArray(ctx.eligibleOwners)&&ctx.eligibleOwners.includes(x));need(candidates.length>0,'CONFIGURATION_REQUIRED');
 const counts=new Map(candidates.map(x=>[x,0]));
 for(const row of s.portfolio??[]){if(row.partyId!==d.partyId&&counts.has(row.ownerId)&&!(s.partyLinks??[]).some(l=>l.sourceId===row.partyId&&l.status==='active'))counts.set(row.ownerId,counts.get(row.ownerId)+1)}
 candidates.sort((x,y)=>counts.get(x)-counts.get(y)||(x<y?-1:x>y?1:0));
 let ownerId;
 if(p.value.strategy){
  const eligible=candidates.filter(x=>x!==current?.ownerId&&counts.get(x)<p.value.maxPortfolio);need(eligible.length>0,'CONFIGURATION_REQUIRED');
  if(p.value.strategy==='round-robin'){
   const ordered=t.owners.filter(x=>candidates.includes(x)),last=(s.territoryRouting??[]).filter(x=>x.policyId===p.id&&x.territoryId===t.id).at(-1);
   const offset=last?ordered.indexOf(last.ownerId):-1;
   ownerId=Array.from({length:ordered.length},(_,i)=>ordered[(offset+1+i)%ordered.length]).find(x=>eligible.includes(x));
  }else ownerId=eligible[0];
 }else ownerId=candidates[0];
 need(ownerId!==current?.ownerId,'INVALID_TRANSITION');
 const result=changePortfolio(s,ctx,{partyId:d.partyId,expectedRevision:d.expectedRevision,actorId:ownerId,reason:d.reason},'portfolio-transfer');
 (s.territoryRouting??=[]).push({partyId:d.partyId,territoryId:t.id,policyId:p.id,version:p.version,ownerId,revision:result.revision,actorId:ctx.actorId,at:ctx.now,...(p.value.strategy?{strategy:p.value.strategy,responseDueAt:new Date(Date.parse(ctx.now)+p.value.responseMinutes*60000).toISOString(),response:null}: {})});
 return {...result,territoryId:t.id,ownerId};
}
export function recordTerritoryResponse(s,ctx,d){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('crm'),'FORBIDDEN');
 need(exact(d,['partyId','expectedRevision','evidenceRef'])&&id(d.partyId)&&uint(d.expectedRevision)&&id(d.evidenceRef));
 activeParty(s,d.partyId);const portfolio=(s.portfolio??[]).find(x=>x.partyId===d.partyId);
 need(portfolio?.ownerId===ctx.actorId,'FORBIDDEN');need(portfolio.revision===d.expectedRevision,'STALE_REVISION');
 const row=(s.territoryRouting??[]).find(x=>x.partyId===d.partyId&&x.revision===d.expectedRevision);
 need(row&&row.ownerId===ctx.actorId&&row.responseDueAt,'CONFIGURATION_REQUIRED');need(!row.response,'ALREADY_EXISTS');
 row.response={at:ctx.now,actorId:ctx.actorId,evidenceRef:d.evidenceRef,classification:'DECLARED_RESPONSE',sla:ctx.now<=row.responseDueAt?'ON_TIME':'LATE'};
 return {status:'RECORDED',id:d.partyId,revision:d.expectedRevision,sla:row.response.sla};
}
export function crmDecisionView(s,allowed){
 const active=x=>!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active');
 return {qualifications:(s.qualifications??[]).filter(x=>allowed(x.partyId)&&active(x)),territoryRouting:(s.territoryRouting??[]).filter(x=>allowed(x.partyId)&&active(x))};
}
