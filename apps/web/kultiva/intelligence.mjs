import {references,coachReply,topicSources} from './knowledge.mjs';
import {farmOverview} from './overview.mjs';
// Deterministic, local recommendations with provenance; no inference model or diagnosis.
export function farmBrain(s,farmId,asOf){
 const x=farmOverview(s,farmId,asOf);if(!x)return null;
 const actions=[];
 const add=(key,priority,count,message,sources=[])=>actions.push({key,priority,count,message,sources});
 if(x.commerce.heldLots)add('recall',0,x.commerce.heldLots,'Maintenir les lots rappelés bloqués et examiner les dossiers.');
 if(x.health.alerts)add('health',0,x.health.alerts,'Examiner les alertes sanitaires et demander un avis qualifié.',topicSources('health'));
 if(x.health.due)add('care',1,x.health.due,'Réaliser les observations de suivi à échéance.');
 if(x.production.overdueTasks)add('plans',1,x.production.overdueTasks,'Examiner les tâches agricoles à échéance.');
 if(!x.geo.lastWeatherDate&&!x.geo.importedClimateDays)add('climate',2,0,'Obtenir des données météo datées avant une décision sensible.',topicSources('climate'));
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
 if(!g||g.status!=='draft_local'||!c||c.status!=='open'||c.mode!=='expert'||typeof asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||asOf<c.date||asOf>g.expires)return null;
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
