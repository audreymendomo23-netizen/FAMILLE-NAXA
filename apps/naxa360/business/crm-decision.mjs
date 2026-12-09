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
 need(exact(v,['territories'])&&Array.isArray(v.territories)&&v.territories.length>0&&v.territories.length<=100);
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
 const ownerId=candidates[0];need(ownerId!==current?.ownerId,'INVALID_TRANSITION');
 const result=changePortfolio(s,ctx,{partyId:d.partyId,expectedRevision:d.expectedRevision,actorId:ownerId,reason:d.reason},'portfolio-transfer');
 (s.territoryRouting??=[]).push({partyId:d.partyId,territoryId:t.id,policyId:p.id,version:p.version,ownerId,revision:result.revision,actorId:ctx.actorId,at:ctx.now});
 return {...result,territoryId:t.id,ownerId};
}
export function crmDecisionView(s,allowed){
 const active=x=>!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active');
 return {qualifications:(s.qualifications??[]).filter(x=>allowed(x.partyId)&&active(x)),territoryRouting:(s.territoryRouting??[]).filter(x=>allowed(x.partyId)&&active(x))};
}
