import {scenario} from './lab.mjs';
import {applySurveillance} from './surveillance.mjs';
import {coachReply,symptomOrientation,references,assessAcademy,retrieveKnowledge,doctorIntake,validateResearchPack} from './knowledge.mjs';
import {physicalScenario,photoAdmission} from './advanced.mjs';
// Experimental and care workflows share the local journal but never mutate production from a simulation.
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=500;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const fail=reason=>({ok:false,reason});
export const stages=['Orientation','Marché','Terrain et vérifications','Sol et eau','Choix de filière','Budget et financement','Préparation','Installation','Suivi','Récolte','Commercialisation','Bilan'];
export const specialties=['phytopathologie','agronomie','sols','irrigation','élevage','aquaculture','agroéconomie'];
export const categories=['culture','santé végétale','élevage','aquaculture','économie','climat','transformation','équipement'];
export const studioState=s=>({experiments:s.experiments??[],trialRuns:s.trialRuns??[],cases:s.cases??[],careEvents:s.careEvents??[],experts:s.experts??[],grants:s.grants??[],consults:s.consults??[],coach:s.coach??[],resources:s.resources??[],study:s.study??[],measurements:s.measurements??[],photoChecks:s.photoChecks??[],carePlans:s.carePlans??[],coachTurns:s.coachTurns??[],triages:s.triages??[],expertNotes:s.expertNotes??[],academyAttempts:s.academyAttempts??[],knowledgeQueries:s.knowledgeQueries??[],researchPacks:s.researchPacks??[]});
const coordinate=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
export function nearbyExperts(rows,{specialty,lat,lon,radiusKm=100}={}){
 if(!specialties.includes(specialty)||!coordinate(lat,lon)||!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>500)return [];
 const rad=Math.PI/180;
 return rows.filter(x=>x.specialty===specialty&&coordinate(x.lat,x.lon)).map(x=>{const a=Math.sin((x.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(x.lat*rad)*Math.sin((x.lon-lon)*rad/2)**2;return {id:x.id,name:x.name,specialty:x.specialty,distanceKm:6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,a)))),verified:false}}).filter(x=>x.distanceKm<=radiusKm).sort((a,b)=>a.distanceKm-b.distanceKm);
}
export function resourceKey(url){
 if(typeof url!=='string'||url.length>2048||/[\s\\]/.test(url))return null;
 const short=/^https:\/\/youtu\.be\/([A-Za-z0-9_-]{11})(?:[?#][^\s]*)?$/.exec(url);
 if(short)return 'youtube:'+short[1];
 const watch=/^https:\/\/(?:www\.|m\.)?youtube\.com\/watch\?([^#]+)(?:#.*)?$/.exec(url);
 if(!watch)return null;
 const matches=watch[1].split('&').filter(x=>x.startsWith('v='));
 return matches.length===1&&/^v=[A-Za-z0-9_-]{11}$/.test(matches[0])?'youtube:'+matches[0].slice(2):null;
}
export function trialComparison(s,farmId,experimentId){
 const rows=studioState(s).trialRuns.filter(x=>x.farmId===farmId&&x.experimentId===experimentId);
 const arms=['control','variant'].map(arm=>{const runs=rows.filter(x=>x.arm===arm);const mean=key=>runs.length?(runs.reduce((sum,x)=>sum+BigInt(x.result[key]),0n)/BigInt(runs.length)).toString():null;return {arm,count:runs.length,meanHarvestG:mean('harvestG'),meanDifferenceXaf:mean('differenceXaf')}});
 return {arms,deltaXaf:arms.every(x=>x.count>0)?(BigInt(arms[1].meanDifferenceXaf)-BigInt(arms[0].meanDifferenceXaf)).toString():null,scientificValidation:false};
}
export function careAlerts(s,farmId,caseId){
 const n=studioState(s),c=n.cases.find(x=>x.id===caseId&&x.farmId===farmId);
 if(!c||c.status!=='open')return [];
 const rows=n.careEvents.filter(x=>x.caseId===caseId&&x.farmId===farmId).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const latest=rows.at(-1),previous=rows.at(-2),alerts=[];
 if(latest&&(latest.severity>=4||previous&&latest.severity>previous.severity))alerts.push({type:'review',message:'Aggravation ou intensité élevée déclarée : solliciter un spécialiste qualifié.',remoteSent:false});
 if(!rows.some(x=>x.type==='followup'))alerts.push({type:'followup',message:'Planifier une nouvelle observation du sujet.',remoteSent:false});
 return alerts;
}
export function caseSummary(s,farmId,caseId){
 const n=studioState(s),c=n.cases.find(x=>x.id===caseId&&x.farmId===farmId);if(!c)return null;
 const events=n.careEvents.filter(x=>x.caseId===caseId&&x.farmId===farmId);
 return {id:c.id,farmId,subject:c.subject,status:c.status,observations:events.map(e=>({date:e.date,severity:e.severity,note:e.note,type:e.type})),diagnosis:null,advice:'Observation et avis qualifié si aggravation; aucun diagnostic ou traitement automatique',verified:false};
}
export function applyStudio(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!int(c.expectedVersion))return fail('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(canonical(prior.command))===JSON.stringify(canonical(c))?{ok:true,state:s,duplicate:true}:fail('EVENT_ID_COLLISION');
 const n=studioState(s),p=c.payload??{},global=['coach.create','coach.advance','resource.add','study.complete','resource.review','coach.ask','resource.batch','study.quiz','study.knowledge','study.researchPack'].includes(c.kind);
 if(global?c.farmId!=='personal':!s.farms.some(f=>f.id===c.farmId))return fail('UNKNOWN_SCOPE');
 if(c.kind==='care.surveillance')return applySurveillance(s,c);
 const get=(k,eid=c.entityId)=>n[k].find(x=>x.id===eid&&x.farmId===c.farmId);
 const fresh=k=>c.expectedVersion===0&&!n[k].some(x=>x.id===c.entityId);
 const add=(k,v)=>{n[k]=[...n[k],{id:c.entityId,farmId:c.farmId,version:1,...v}]};
 const patch=(k,x,v)=>{n[k]=n[k].map(y=>y.id===x.id&&y.farmId===x.farmId?{...y,...v,version:y.version+1}:y)};
 const match=x=>x&&x.version===c.expectedVersion;
 switch(c.kind){
 case 'experiment.create':{
 const cycle=p.cycleId?s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId):null;
 if(!fresh('experiments')||!label(p.title)||!categories.includes(p.category)||!label(p.hypothesis)||p.cycleId&&!cycle)return fail('INVALID_EXPERIMENT');
 add('experiments',{title:p.title.trim(),category:p.category,hypothesis:p.hypothesis.trim(),cycleId:cycle?.id??null,status:'draft',mode:'simulation_only'});break;}
 case 'experiment.start':{
 const e=get('experiments');if(!match(e)||e.status!=='draft'||!label(p.control)||!label(p.variant)||p.control.trim()===p.variant.trim())return fail('INVALID_PROTOCOL');
 patch('experiments',e,{control:p.control.trim(),variant:p.variant.trim(),status:'running'});break;}
 case 'experiment.run':{
 const e=get('experiments',p.experimentId);if(!fresh('trialRuns')||!e||e.status!=='running'||!['control','variant'].includes(p.arm)||!day(p.date))return fail('INVALID_RUN');
 let result;try{result=scenario(p.inputs)}catch{return fail('INVALID_SCENARIO')}
 add('trialRuns',{experimentId:e.id,arm:p.arm,date:p.date,inputs:{...p.inputs},result,mode:'simulation_only'});break;}
 case 'experiment.pause':case 'experiment.resume':{
 const e=get('experiments'),from=c.kind==='experiment.pause'?'running':'paused';if(!match(e)||e.status!==from||!label(p.reference))return fail('INVALID_TRANSITION');
 patch('experiments',e,{status:from==='running'?'paused':'running',lastTransitionReference:p.reference.trim()});break;}
 case 'experiment.measure':{
 const e=get('experiments',p.experimentId);if(!fresh('measurements')||!e||e.status!=='running'||!['control','variant'].includes(p.arm)||!day(p.date)||!label(p.reference))return fail('INVALID_MEASUREMENT');
 let result;try{result=physicalScenario(p.model,p.inputs)}catch{return fail('INVALID_MEASUREMENT')}
 add('measurements',{experimentId:e.id,arm:p.arm,date:p.date,reference:p.reference.trim(),result,mode:'arithmetic_hypothesis'});break;}
 case 'experiment.closeMeasured':{
 const e=get('experiments');const rows=(s.fieldTrials??[]).filter(x=>x.farmId===c.farmId&&x.experimentId===c.entityId);
 if(!match(e)||e.status!=='running'||!label(p.conclusion)||!day(p.date)||rows.some(x=>x.date>p.date)||!['control','variant'].every(a=>rows.filter(x=>x.arm===a).length>=2))return fail('MEASURED_REPLICATES_REQUIRED');
 patch('experiments',e,{status:'closed',conclusion:p.conclusion.trim(),closedDate:p.date,closureMode:'declared_measurements',scientificValidation:false});break;}
 case 'experiment.close':{
 const e=get('experiments');if(!match(e)||e.status!=='running'||!label(p.conclusion)||!['control','variant'].every(arm=>n.trialRuns.some(r=>r.experimentId===e.id&&r.farmId===c.farmId&&r.arm===arm)))return fail('INCOMPLETE_TRIAL');
 patch('experiments',e,{status:'closed',conclusion:p.conclusion.trim()});break;}
 case 'case.create':{
 const cycle=s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId);
 if(!fresh('cases')||!cycle||!label(p.subject)||!day(p.date)||p.date<cycle.start||!label(p.symptoms)||!['self','expert'].includes(p.mode))return fail('INVALID_CASE');
 add('cases',{cycleId:cycle.id,subject:p.subject.trim(),symptoms:p.symptoms.trim(),date:p.date,mode:p.mode,status:'open',diagnosis:null});break;}
 case 'case.mode':{
 const x=get('cases');if(!match(x)||x.status!=='open'||!['self','expert'].includes(p.mode)||x.mode===p.mode||p.consent!==true||!label(p.reference))return fail('INVALID_CARE_MODE');
 patch('cases',x,{mode:p.mode,modeReference:p.reference.trim()});
 if(p.mode==='self')n.grants=n.grants.map(g=>g.caseId===x.id&&g.farmId===x.farmId&&g.status==='draft_local'?{...g,status:'revoked',remoteAccess:false,version:g.version+1}:g);
 break;}
 case 'case.triage':{
 const x=get('cases',p.caseId),result=doctorIntake(p);
 if(!fresh('triages')||!x||x.status!=='open'||!day(p.date)||p.date<x.date||!result)return fail('INVALID_TRIAGE');
 add('triages',{caseId:x.id,date:p.date,organs:[...new Set(p.organs)],crop:p.crop.trim(),symptoms:p.symptoms.trim(),severity:p.severity,result});break;}
 case 'case.photoCheck':{
 const x=get('cases',p.caseId);if(!fresh('photoChecks')||!x||x.status!=='open'||!day(p.date)||p.date<x.date)return fail('INVALID_PHOTO_CHECK');
 const metadata={mime:p.mime,bytes:p.bytes,width:p.width,height:p.height},result=photoAdmission(metadata);
 if(result.status==='retake')return fail('INVALID_PHOTO_CHECK');
 add('photoChecks',{caseId:x.id,date:p.date,metadata,result,photoStored:false});break;}
 case 'care.plan':{
 const x=get('cases',p.caseId);if(!fresh('carePlans')||!x||x.status!=='open'||!day(p.due)||p.due<x.date||!['observe','contact_expert','review_document'].includes(p.action)||!label(p.reference))return fail('INVALID_CARE_PLAN');
 add('carePlans',{caseId:x.id,action:p.action,due:p.due,reference:p.reference.trim(),status:'planned',prescription:false});break;}
 case 'care.complete':{
 const x=get('carePlans'),parent=x&&get('cases',x.caseId);if(!match(x)||!parent||parent.status!=='open'||x.status!=='planned'||!day(p.date)||p.date<parent.date||!label(p.reference))return fail('INVALID_CARE_PLAN');
 patch('carePlans',x,{status:'completed_declared',completedAt:p.date,completionReference:p.reference.trim()});break;}
 case 'care.record':{
 const x=get('cases',p.caseId);
 if(!fresh('careEvents')||!x||x.status!=='open'||!day(p.date)||p.date<x.date||!int(p.severity)||p.severity>5||!label(p.note)||!['observation','action_declared','followup'].includes(p.type))return fail('INVALID_CARE');
 add('careEvents',{caseId:x.id,date:p.date,severity:p.severity,note:p.note.trim(),type:p.type,verification:'declared'});break;}
 case 'case.close':{
 const x=get('cases');if(!match(x)||x.status!=='open'||!label(p.reference)||!['improved_declared','referred','stopped'].includes(p.outcome)||!n.careEvents.some(y=>y.caseId===x.id&&y.farmId===c.farmId&&y.type==='followup'))return fail('FOLLOWUP_REQUIRED');
 patch('cases',x,{status:'closed',outcome:p.outcome,reference:p.reference.trim(),verifiedCure:false});n.grants=n.grants.map(g=>g.caseId===x.id&&g.farmId===x.farmId&&g.status==='draft_local'?{...g,status:'revoked',remoteAccess:false,version:g.version+1}:g);break;}
 case 'expert.create':
 if(!fresh('experts')||!label(p.name)||!specialties.includes(p.specialty)||!coordinate(p.lat,p.lon)||!label(p.contactAlias))return fail('INVALID_EXPERT');
 add('experts',{name:p.name.trim(),specialty:p.specialty,lat:p.lat,lon:p.lon,contactAlias:p.contactAlias.trim(),verified:false,mode:'fixture_only'});break;
 case 'grant.create':{
 const x=get('cases',p.caseId),e=get('experts',p.expertId);
 if(!fresh('grants')||!x||x.status!=='open'||x.mode!=='expert'||!e||p.consent!==true||!day(p.expires)||p.expires<x.date||!Array.isArray(p.fields)||!p.fields.length||p.fields.some(f=>!['subject','observations'].includes(f)))return fail('INVALID_GRANT');
 add('grants',{caseId:x.id,expertId:e.id,fields:[...new Set(p.fields)],expires:p.expires,status:'draft_local',remoteAccess:false});break;}
 case 'grant.revoke':{
 const g=get('grants');if(!match(g)||g.status!=='draft_local')return fail('INVALID_GRANT');
 patch('grants',g,{status:'revoked',remoteAccess:false});break;}
 case 'consult.create':{
 const g=get('grants',p.grantId);if(!fresh('consults')||!g||g.status!=='draft_local'||!day(p.date)||p.date>g.expires||!label(p.note)||!n.cases.some(x=>x.id===g.caseId&&x.farmId===c.farmId&&x.status==='open'&&x.mode==='expert'&&p.date>=x.date))return fail('INVALID_CONSULT');
 add('consults',{caseId:g.caseId,expertId:g.expertId,grantId:g.id,date:p.date,note:p.note.trim(),status:'draft_local',notificationSent:false});break;}
 case 'expert.note':{
 const g=get('grants',p.grantId),x=g&&get('cases',g.caseId);
 if(!fresh('expertNotes')||!g||g.status!=='draft_local'||!x||x.status!=='open'||x.mode!=='expert'||!day(p.date)||p.date<x.date||p.date>g.expires||!label(p.note)||!label(p.reference))return fail('INVALID_EXPERT_NOTE');
 add('expertNotes',{caseId:x.id,grantId:g.id,date:p.date,note:p.note.trim(),reference:p.reference.trim(),authorship:'local_fixture_unverified',remoteSent:false});break;}
 case 'coach.create':
 if(!fresh('coach')||!label(p.goal)||!label(p.region)||!int(p.budgetXaf)||!['none','owned','rent','partner'].includes(p.land)||!label(p.track))return fail('INVALID_PROFILE');
 add('coach',{goal:p.goal.trim(),region:p.region.trim(),budgetXaf:p.budgetXaf,land:p.land,track:p.track.trim(),stage:0,evidence:[],mode:'guided_checklist'});break;
 case 'coach.advance':{
 const x=get('coach');if(!match(x)||x.stage>=stages.length||!label(p.reference)||p.confirm!==true||x.stage===2&&p.landChecked!==true)return fail('PREREQUISITE_REQUIRED');
 patch('coach',x,{stage:x.stage+1,evidence:[...x.evidence,{stage:x.stage,reference:p.reference.trim(),verification:'self_declared'}]});break;}
 case 'coach.ask':{
 const x=get('coach',p.projectId),reply=coachReply(x,p.question);
 if(!fresh('coachTurns')||!x||!reply||!day(p.date))return fail('INVALID_COACH_QUESTION');
 add('coachTurns',{projectId:x.id,date:p.date,question:p.question.trim(),reply});break;}
 case 'resource.review':{
 const x=get('resources');
 if(!match(x)||x.status!=='pending_review'||!['accepted_link_local','rejected_local'].includes(p.decision)||!label(p.reference)||p.confirm!==true)return fail('INVALID_RESOURCE_REVIEW');
 patch('resources',x,{status:p.decision,reviewReference:p.reference.trim(),offlineAllowed:false,rightsVerified:false});break;}
 case 'resource.batch':{
 if(c.expectedVersion!==0||!Array.isArray(p.items)||!p.items.length||p.items.length>200||p.confirm!==true)return fail('INVALID_RESOURCE_BATCH');
 const seen=new Set([...n.resources.map(x=>x.key),...references.map(x=>resourceKey(x.url)).filter(Boolean)]),rows=[];
 for(const [i,item] of p.items.entries()){
  const key=resourceKey(item?.url),rid=c.entityId+'-'+i;
  if(!key||seen.has(key)||!id(rid)||n.resources.some(x=>x.id===rid)||!label(item.title)||!label(item.topic)||!label(item.publisher))return fail('INVALID_OR_DUPLICATE_RESOURCE');
  seen.add(key);rows.push({id:rid,farmId:c.farmId,version:1,key,title:item.title.trim(),topic:item.topic.trim(),publisher:item.publisher.trim(),url:'https://www.youtube.com/watch?v='+key.slice(8),status:'pending_review',offlineAllowed:false});
 }
 n.resources=[...n.resources,...rows];break;}
 case 'resource.add':{
 const key=resourceKey(p.url);if(!fresh('resources')||!key||!label(p.title)||!label(p.topic)||!label(p.publisher)||(n.resources.some(x=>x.key===key)||references.some(x=>resourceKey(x.url)===key)))return fail('INVALID_OR_DUPLICATE_RESOURCE');
 add('resources',{key,title:p.title.trim(),topic:p.topic.trim(),publisher:p.publisher.trim(),url:'https://www.youtube.com/watch?v='+key.slice(8),status:'pending_review',offlineAllowed:false});break;}
 case 'study.researchPack':{
 const pack=validateResearchPack(p.pack);
 if(!fresh('researchPacks')||!day(p.date)||p.confirm!==true||!pack||n.researchPacks.length>=5||n.researchPacks.some(x=>JSON.stringify(x.pack.chunks.map(c=>[c.id,c.source.retrievalSha256]))===JSON.stringify(pack.chunks.map(c=>[c.id,c.source.retrievalSha256]))))return fail('INVALID_RESEARCH_PACK');
 add('researchPacks',{date:p.date,pack});break;}
 case 'study.knowledge':{
 const result=retrieveKnowledge(p.question);
 if(!fresh('knowledgeQueries')||!result||!day(p.date))return fail('INVALID_KNOWLEDGE_QUERY');
 add('knowledgeQueries',{question:p.question.trim(),date:p.date,result});break;}
 case 'study.quiz':{
 const result=assessAcademy(p.topic,p.answer);
 if(!fresh('academyAttempts')||!result||!day(p.date))return fail('INVALID_QUIZ');
 add('academyAttempts',{...result,date:p.date,answer:p.answer,verification:'local_assessment'});break;}
 case 'study.complete':{
 const x=get('resources',p.resourceId),r=references.find(v=>v.id===p.resourceId&&v.type!=='dataset_candidate'&&v.type!=='data_portal');
 if(!fresh('study')||(!x&&!r)||x?.status==='rejected_local'||!label(p.note)||!day(p.date))return fail('INVALID_STUDY');
 add('study',{resourceId:x?.id??r.id,date:p.date,note:p.note.trim(),status:'self_declared',credential:false});break;}
 default:return fail('UNKNOWN_KIND');
 }
 return {ok:true,state:{...s,...n,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
