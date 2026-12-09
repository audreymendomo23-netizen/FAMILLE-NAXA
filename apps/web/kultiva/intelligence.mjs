import {references,coachReply,topicSources} from './knowledge.mjs';
import {farmOverview} from './overview.mjs';
import {climateImport} from './field.mjs';
// Deterministic, local recommendations with provenance; no inference model or diagnosis.
export function farmBrain(s,farmId,asOf){
 const x=farmOverview(s,farmId,asOf);if(!x)return null;
 const actions=[];
 const add=(key,priority,count,message,sources=[])=>actions.push({key,priority,count,message,sources});
 if(x.commerce.heldLots)add('recall',0,x.commerce.heldLots,'Maintenir les lots rappelés bloqués et examiner les dossiers.');
 if(x.health.alerts)add('health',0,x.health.alerts,'Examiner les alertes sanitaires et demander un avis qualifié.',topicSources('health'));
 if(x.health.due)add('care',1,x.health.due,'Réaliser les observations de suivi à échéance.');
 if(x.production.overdueTasks)add('plans',1,x.production.overdueTasks,'Examiner les tâches agricoles à échéance.');
 if((!x.geo.lastWeatherDate||x.geo.weatherAgeDays>7)&&!climateWindow(s,farmId,asOf,7)?.complete)add('climate',2,0,'Obtenir des données météo datées avant une décision sensible.',topicSources('climate'));
 if(x.livestock.heads!=='0'&&!x.livestock.identifiedAnimals)add('animal',2,x.livestock.heads,'Vérifier le suivi et l’identification du cheptel.',topicSources('animal'));
 if(x.aquaculture.fish!=='0'&&!x.aquaculture.waterRecords)add('aquaculture',2,x.aquaculture.fish,'Consigner les observations du bassin.',topicSources('aquaculture'));
 if(x.lab.running&&!x.lab.declaredMeasurements)add('research',2,x.lab.running,'Documenter les mesures distinctes des simulations.',topicSources('research'));
 if(x.production.nurseryPlants!=='0')add('nursery',2,x.production.nurseryPlants,'Vérifier les transferts de plants et le calendrier du cycle.');
 return {farmId,asOf,actions:actions.sort((a,b)=>a.priority-b.priority),mode:'local_rules',requiresHumanDecision:true,diagnosis:null,verified:false};
}
export function visionReadiness(manifest){
 const valid=manifest&&typeof manifest==='object'&&typeof manifest.artifactSha256==='string'&&/^[a-f0-9]{64}$/.test(manifest.artifactSha256)&&typeof manifest.licenseReference==='string'&&manifest.licenseReference.trim()&&typeof manifest.evaluationReference==='string'&&manifest.evaluationReference.trim()&&Array.isArray(manifest.crops)&&manifest.crops.length>0;
 return {status:valid?'candidate_requires_independent_review':'missing_model_evidence',inferenceEnabled:false,diagnosis:null};
}
export function coachContext(project,question,s){
 const reply=coachReply(project,question);if(!reply)return null;
 const land=(s.launchDossiers??[]).filter(x=>x.farmId==='personal'&&x.domain==='landSearch'&&x.decision==='shortlisted_local').length;
 // Personal project association has not been implemented: never infer ownership of a dossier.
 return {...reply,context:{stage:project.stage,budgetDeclared:project.budgetXaf,landDeclared:project.land,unlinkedLandShortlists:land},sourceIds:reply.sourceIds.filter(id=>references.some(r=>r.id===id)),generatedByLLM:false};
}
export function expertProjection(s,farmId,grantId,asOf){
 const g=(s.grants??[]).find(x=>x.id===grantId&&x.farmId===farmId),c=g&&(s.cases??[]).find(x=>x.id===g.caseId&&x.farmId===farmId);
 if(!g||!Array.isArray(g.fields)||!g.fields.length||g.fields.some(f=>!['subject','observations'].includes(f))||g.status!=='draft_local'||!c||c.status!=='open'||c.mode!=='expert'||typeof asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString().slice(0,10)!==asOf||asOf<c.date||asOf>g.expires)return null;
 const data={};if(g.fields.includes('subject'))data.subject=c.subject;
 if(g.fields.includes('observations'))data.observations=(s.careEvents??[]).filter(x=>x.farmId===farmId&&x.caseId===c.id&&x.date<=asOf).map(x=>({date:x.date,type:x.type,severity:x.severity,note:x.note}));
 return {data,localPreview:true,remoteAccess:false,notificationSent:false};
}
export function nasaRequest({lat,lon,start,end,asOf,consent}={}){
 const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(consent!==true||!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180||![start,end,asOf].every(day)||start>end||end>asOf||(Date.parse(end)-Date.parse(start))/86400000>365)return null;
 // Round to approx 0.1 degree; not an exact farm location. User initiates link.
 return 'https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,PRECTOTCORR&community=AG&longitude='+lon.toFixed(1)+'&latitude='+lat.toFixed(1)+'&start='+start.replaceAll('-','')+'&end='+end.replaceAll('-','')+'&format=JSON';
}

export function climateWindow(s,farmId,asOf,days=7){
 const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!date(asOf)||!Number.isSafeInteger(days)||days<1||days>31||!s?.farms?.some(f=>f.id===farmId))return null;
 const start=new Date(Date.parse(asOf)-(days-1)*86400000).toISOString().slice(0,10),rows=new Map(),conflicts=new Set();
 for(const g of s.climateDays??[]){if(g.farmId!==farmId||!Array.isArray(g.rows))continue;for(const r of g.rows){if(!date(r.date)||r.date<start||r.date>asOf||!Number.isSafeInteger(r.temperatureDeciC)||r.temperatureDeciC< -1000||r.temperatureDeciC>800||!Number.isSafeInteger(r.rainMicromm)||r.rainMicromm<0||r.rainMicromm>2000000)continue;const p=rows.get(r.date);if(p&&(p.temperatureDeciC!==r.temperatureDeciC||p.rainMicromm!==r.rainMicromm))conflicts.add(r.date);else rows.set(r.date,r);}}
 for(const d of conflicts)rows.delete(d);return {start,end:asOf,days,observed:rows.size,missing:days-rows.size,conflicts:conflicts.size,rainMicromm:[...rows.values()].reduce((n,x)=>n+x.rainMicromm,0),complete:rows.size===days,verifiedSource:false,forecast:false};
}

/** User-initiated historical request only. Coordinates rounded by nasaRequest. Never retry silently. */
export async function fetchNasaHistory(params,fetcher=globalThis.fetch){
 const url=nasaRequest(params);
 if(!url||typeof fetcher!=='function')return {ok:false,reason:'INVALID_REQUEST'};
 try{
 const res=await fetcher(url,{method:'GET',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
 if(!res.ok||!res.body||!res.headers.get('content-type')?.includes('json'))return {ok:false,reason:'SOURCE_UNAVAILABLE'};
 const reader=res.body.getReader(),parts=[];let bytes=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>250000){await reader.cancel();return {ok:false,reason:'RESPONSE_TOO_LARGE'}}parts.push(value)}}finally{reader.releaseLock()}
 const buffer=new Uint8Array(bytes);let offset=0;for(const p of parts){buffer.set(p,offset);offset+=p.byteLength}
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer)),parsed=climateImport(data,params.asOf);
 if(!parsed||parsed.rows.some(r=>r.date<params.start||r.date>params.end))return {ok:false,reason:'INVALID_SOURCE_DATA'};
 const [lon,lat]=data.geometry.coordinates;
 if(Math.abs(lon-Number(params.lon.toFixed(1)))>0.51||Math.abs(lat-Number(params.lat.toFixed(1)))>0.51)return {ok:false,reason:'LOCATION_MISMATCH'};
 return {ok:true,data,summary:parsed,reference:'NASA POWER – historique demandé, coordonnées arrondies',forecast:false};
 }catch{return {ok:false,reason:'SOURCE_UNAVAILABLE'}}
}

// Evidence checklist for admission to independent review, NOT an activation gate.
export function modelEvidence(manifest){
 const m=manifest??{},missing=[];
 const nonempty=v=>typeof v==='string'&&v.trim().length>0&&v.length<=500;
 const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 const metric=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
 if(!nonempty(m.modelId)||!nonempty(m.version))missing.push('identity');
 if(!sha(m.artifactSha256)||!Number.isSafeInteger(m.artifactBytes)||m.artifactBytes<=0)missing.push('artifact');
 if(!nonempty(m.licenseReference)||m.redistributionReviewed!==true)missing.push('rights');
 if(!sha(m.datasetSha256)||!nonempty(m.datasetLicenseReference))missing.push('dataset');
 if(!Array.isArray(m.crops)||!m.crops.length||!m.crops.every(nonempty))missing.push('crop_scope');
 if(!nonempty(m.evaluationReference)||m.independentHoldout!==true||!Number.isSafeInteger(m.evaluationCount)||m.evaluationCount<1)missing.push('evaluation');
 if(!metric(m.macroF1)||!metric(m.calibrationError)||!metric(m.abstentionRate)||!metric(m.unknownRecall))missing.push('metrics');
 if(!nonempty(m.unknownPolicyReference)||!nonempty(m.rollbackReference))missing.push('operational_policy');
 return {status:missing.length?'missing_evidence':'ready_for_independent_review',missing,inferenceEnabled:false,scientificValidation:false,diagnosis:null};
}
