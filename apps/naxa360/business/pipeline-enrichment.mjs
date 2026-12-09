// Native pipeline enrichment; never modifies the native stage or records a confirmed sale.
import {partyAccess} from './portfolio-reference.mjs';
import {activeParty} from './business-extension.mjs';
import {roundRatio} from '../domain/domain.mjs';
import {evaluatePublishedFormula} from './formula-studio.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const pipelineKinds=['opportunity-enrichment'];
export function validatePipelineEnrichment(kind,v){
 need(kind==='opportunity-enrichment'&&exact(v,['productId','currency','stageProbabilities','lossReasons','maxHorizonDays',...(Object.hasOwn(v,'coverageMode')?['coverageMode']:[]),...(Object.hasOwn(v,'forecastFormula')?['forecastFormula']:[])])&&(!Object.hasOwn(v,'coverageMode')||['enriched-reference','native-atomic-required'].includes(v.coverageMode))&&id(v.productId)&&/^[A-Z]{3}$/.test(v.currency)&&Array.isArray(v.stageProbabilities)&&v.stageProbabilities.length>=1&&v.stageProbabilities.length<=32&&Array.isArray(v.lossReasons)&&v.lossReasons.length<=32&&uint(v.maxHorizonDays)&&v.maxHorizonDays>=1&&v.maxHorizonDays<=3660);
 if(Object.hasOwn(v,'forecastFormula'))need(exact(v.forecastFormula,['id','version'])&&id(v.forecastFormula.id)&&uint(v.forecastFormula.version)&&v.forecastFormula.version>0);
 const seen=new Set();for(const x of v.stageProbabilities){need(exact(x,['stageId','probabilityBps','terminal'])&&id(x.stageId)&&!seen.has(x.stageId)&&uint(x.probabilityBps)&&x.probabilityBps<=10000&&typeof x.terminal==='boolean');seen.add(x.stageId)}
 need(v.lossReasons.every(id)&&new Set(v.lossReasons).size===v.lossReasons.length);
}
export async function readLinkedOpportunity(s,ctx,d,read){
 activeParty(s,d.partyId);need(id(d.opportunityId),'INVALID_INPUT');
 const l=(s.nativeProspectLinks??[]).find(x=>x.partyId===d.partyId);need(l,'CONFIGURATION_REQUIRED');need(typeof read==='function','DATA_UNAVAILABLE');
 const o=await read(ctx,{prospectId:l.prospectId,opportunityId:d.opportunityId});
 need(o?.status==='OK'&&o.tenantId===ctx.tenantId&&o.actorId===ctx.actorId&&o.prospectId===l.prospectId&&o.sourceEventId===l.sourceEventId&&o.productId===l.productId&&o.opportunityId===d.opportunityId&&id(o.stageId)&&uint(o.revision)&&o.revision>=1,'FORBIDDEN');return o;
}
export function saveOpportunity(s,ctx,d,p,o){
 need(exact(d,['partyId','opportunityId','policyId','version','expectedRevision','expectedNativeRevision','amountMinor','expectedCloseAt','nextStep','lossReason'])&&uint(d.expectedRevision)&&d.expectedRevision<Number.MAX_SAFE_INTEGER&&uint(d.expectedNativeRevision)&&typeof d.amountMinor==='string'&&/^(0|[1-9][0-9]{0,39})$/.test(d.amountMinor)&&iso(d.expectedCloseAt)&&d.expectedCloseAt>=ctx.now&&Date.parse(d.expectedCloseAt)-Date.parse(ctx.now)<=p.value.maxHorizonDays*86400000&&txt(d.nextStep,500)&&(d.lossReason===null||p.value.lossReasons.includes(d.lossReason)));
 need(o.productId===p.value.productId,'CONFIGURATION_REQUIRED');need(o.revision===d.expectedNativeRevision,'STALE_REVISION');const stage=p.value.stageProbabilities.find(x=>x.stageId===o.stageId);need(stage,'CONFIGURATION_REQUIRED');
 need(!d.lossReason||stage.terminal,'INVALID_TRANSITION');
 const rows=s.opportunityDetails??=[];let r=rows.find(x=>x.opportunityId===o.opportunityId);
 need(!r||r.partyId===d.partyId,'FORBIDDEN');need((r?.revision??0)===d.expectedRevision,'STALE_REVISION');
 if(!r){r={partyId:d.partyId,opportunityId:o.opportunityId,revision:0,history:[]};rows.push(r)}
 if(r.revision)r.history.push({revision:r.revision,policyId:r.policyId,version:r.version,nativeRevision:r.nativeRevision,stageId:r.stageId,amountMinor:r.amountMinor,expectedCloseAt:r.expectedCloseAt,nextStep:r.nextStep,lossReason:r.lossReason,at:r.updatedAt,actorId:r.updatedBy});
 Object.assign(r,{policyId:p.id,version:p.version,nativeRevision:o.revision,stageId:o.stageId,amountMinor:d.amountMinor,currency:p.value.currency,expectedCloseAt:d.expectedCloseAt,nextStep:d.nextStep,lossReason:d.lossReason,revision:r.revision+1,updatedBy:ctx.actorId,updatedAt:ctx.now});
 return {status:'UPDATED',id:r.opportunityId,revision:r.revision};
}
function weightedForecast(s,p,amount,stage){
 const ref=p.value.forecastFormula;
 if(!ref)return {value:roundRatio(BigInt(amount)*BigInt(stage.probabilityBps),10000n,'half_up').toString(),formula:null};
 const result=evaluatePublishedFormula(s,ref,[{id:'amount',unit:p.value.currency,value:amount},{id:'rate',unit:'scalar',value:String(stage.probabilityBps)}],p.value.currency);
 need(BigInt(result.value)>=0n&&BigInt(result.value)<=BigInt(amount)&&(stage.probabilityBps!==0||result.value==='0'),'CONFIGURATION_REQUIRED');
 return {value:result.value,formula:{id:result.formulaId,version:result.formulaVersion}};
}
export function opportunityView(s,ctx,d,p,o){
 need(exact(d,['partyId','opportunityId','policyId','version']));
 need(o.productId===p.value.productId,'CONFIGURATION_REQUIRED');const stage=p.value.stageProbabilities.find(x=>x.stageId===o.stageId);need(stage,'CONFIGURATION_REQUIRED');
 const r=(s.opportunityDetails??[]).find(x=>x.opportunityId===o.opportunityId&&x.partyId===d.partyId);
 const stale=!!r&&(r.nativeRevision!==o.revision||r.policyId!==p.id||r.version!==p.version);
 let weighted=null;try{if(r&&!stale&&!stage.terminal)weighted=weightedForecast(s,p,r.amountMinor,stage)}catch(e){if(['CONFIGURATION_REQUIRED','INVALID_INPUT'].includes(e.message))return {status:'DATA_UNAVAILABLE',reason:'FORECAST_FORMULA_UNAVAILABLE'};throw e}
 return {status:'OK',classification:'DECLARED_PIPELINE_ESTIMATE_NOT_REVENUE',opportunityId:o.opportunityId,stageId:o.stageId,nativeRevision:o.revision,detailRevision:r?.revision??0,details:r?{amountMinor:r.amountMinor,currency:r.currency,expectedCloseAt:r.expectedCloseAt,nextStep:r.nextStep,lossReason:r.lossReason,updatedAt:r.updatedAt,stale}:null,weightedMinor:weighted?.value??null,forecastFormula:weighted?.formula??null,probabilityBps:stage.probabilityBps};
}

// Aggregate only the authorized enriched portfolio, not all native opportunities.
// Each live source read is independent; refuse a partial total when a visible candidate is stale.
export async function pipelineForecast(s,ctx,d,p,read){
 need(exact(d,['policyId','version','throughExclusive'])&&iso(d.throughExclusive)&&d.throughExclusive>ctx.now&&Date.parse(d.throughExclusive)-Date.parse(ctx.now)<=p.value.maxHorizonDays*86400000,'INVALID_INPUT');
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('crm'),'FORBIDDEN');
 if(typeof read!=='function')return {status:'DATA_UNAVAILABLE'};
 const strict=p.value.coverageMode==='native-atomic-required';
 let native=null,nativeTerminal=0;
 if(strict){
  if(typeof read.snapshot!=='function')return {status:'DATA_UNAVAILABLE',reason:'ATOMIC_NATIVE_SOURCE_REQUIRED'};
  const q=await read.snapshot(ctx,{productId:p.value.productId,asOf:ctx.now});
  if(q?.status!=='OK'||q.tenantId!==ctx.tenantId||q.actorId!==ctx.actorId||q.productId!==p.value.productId||q.asOf!==ctx.now||q.consistency!=='REPEATABLE_READ_SINGLE_TRANSACTION'||!Array.isArray(q.rows)||q.rows.length>200)return {status:'DATA_UNAVAILABLE',reason:'NATIVE_COVERAGE_UNAVAILABLE'};
  native=new Map();
  for(const o of q.rows){
   if(o?.status!=='OK'||o.tenantId!==ctx.tenantId||o.actorId!==ctx.actorId||o.productId!==p.value.productId||![o.prospectId,o.sourceEventId,o.opportunityId,o.stageId].every(id)||!uint(o.revision)||o.revision<1||native.has(o.opportunityId))return {status:'DATA_UNAVAILABLE',reason:'NATIVE_COVERAGE_UNAVAILABLE'};
   native.set(o.opportunityId,o);
   const stage=p.value.stageProbabilities.find(x=>x.stageId===o.stageId);
   if(!stage)return {status:'DATA_UNAVAILABLE',reason:'REFRESH_REQUIRED'};
   if(stage.terminal){nativeTerminal++;continue}
   const r=(s.opportunityDetails??[]).find(x=>x.opportunityId===o.opportunityId);
   const l=(s.nativeProspectLinks??[]).find(x=>x.partyId===r?.partyId&&x.prospectId===o.prospectId&&x.sourceEventId===o.sourceEventId&&x.productId===o.productId);
   if(!r||!l||!partyAccess(s,ctx,r.partyId,'crm')||(s.partyLinks??[]).some(x=>x.sourceId===r.partyId&&x.status==='active')||r.policyId!==p.id||r.version!==p.version||r.nativeRevision!==o.revision||r.stageId!==o.stageId||r.currency!==p.value.currency)return {status:'DATA_UNAVAILABLE',reason:'NATIVE_ENRICHMENT_INCOMPLETE'};
  }
 }
 const candidates=(s.opportunityDetails??[]).filter(r=>r.policyId===p.id&&r.expectedCloseAt<d.throughExclusive&&partyAccess(s,ctx,r.partyId,'crm')&&!(s.partyLinks??[]).some(l=>l.sourceId===r.partyId&&l.status==='active'));
 if(candidates.length===0)return {status:'DATA_UNAVAILABLE',reason:'NO_VISIBLE_ENRICHED_OPPORTUNITIES'};
 if(candidates.length>(strict?200:50))return {status:'DATA_UNAVAILABLE',reason:'SCOPE_EXCEEDS_REFERENCE_LIMIT'};
 let gross=0n,weighted=0n,overdue=0,terminal=0;const stages=new Map();
 for(const r of candidates){
  let o;try{o=strict?await readLinkedOpportunity(s,ctx,{partyId:r.partyId,opportunityId:r.opportunityId},async()=>native.get(r.opportunityId)):await readLinkedOpportunity(s,ctx,{partyId:r.partyId,opportunityId:r.opportunityId},read)}catch(e){if(['FORBIDDEN','CONFIGURATION_REQUIRED','DATA_UNAVAILABLE'].includes(e.message))return {status:'DATA_UNAVAILABLE',reason:'SOURCE_NOT_AVAILABLE_FOR_ALL_CANDIDATES'};throw e}
  const stage=p.value.stageProbabilities.find(x=>x.stageId===o.stageId);
  if(!stage||o.productId!==p.value.productId||r.currency!==p.value.currency||r.version!==p.version||r.nativeRevision!==o.revision||r.stageId!==o.stageId)return {status:'DATA_UNAVAILABLE',reason:'REFRESH_REQUIRED'};
  if(stage.terminal){terminal++;continue}
  if(r.expectedCloseAt<ctx.now){overdue++;continue}
  const value=BigInt(r.amountMinor);let score;try{score=BigInt(weightedForecast(s,p,r.amountMinor,stage).value)}catch(e){if(['CONFIGURATION_REQUIRED','INVALID_INPUT'].includes(e.message))return {status:'DATA_UNAVAILABLE',reason:'FORECAST_FORMULA_UNAVAILABLE'};throw e}
  const g=stages.get(o.stageId)??{stageId:o.stageId,count:0,gross:0n,weighted:0n};g.count++;g.gross+=value;g.weighted+=score;stages.set(o.stageId,g);gross+=value;weighted+=score;
 }
 if(!stages.size)return {status:'DATA_UNAVAILABLE',reason:'NO_CURRENT_OPEN_OPPORTUNITIES'};
 return {status:'OK',classification:'AUTHORIZED_ENRICHED_PIPELINE_ESTIMATE_NOT_REVENUE',consistency:strict?'REPEATABLE_READ_SINGLE_TRANSACTION':'INDEPENDENT_SOURCE_READS',coverage:strict?'AUTHORIZED_NATIVE_ACTOR_PRODUCT_SCOPE':'VISIBLE_ENRICHED_RECORDS_ONLY',asOf:ctx.now,throughExclusive:d.throughExclusive,currency:p.value.currency,policyId:p.id,version:p.version,forecastFormula:p.value.forecastFormula??null,openCount:candidates.length-overdue-terminal,overdueCount:overdue,terminalCount:strict?nativeTerminal:terminal,grossMinor:gross.toString(),weightedMinor:weighted.toString(),stages:[...stages.values()].sort((a,b)=>a.stageId.localeCompare(b.stageId)).map(x=>({stageId:x.stageId,count:x.count,grossMinor:x.gross.toString(),weightedMinor:x.weighted.toString()}))};
}
