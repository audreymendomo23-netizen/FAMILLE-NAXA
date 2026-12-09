// Reference business aggregate. Trusted actor, time, facts and scope are injected server-side.
// No external sending, file access, payroll, or payment mutation.
import {financialPrivacyKinds,validateFinancialPrivacy,taxQuote,checkPrivacyAccess,privacyView,privacyCommand} from './financial-privacy.mjs';
import {closure3Kinds,validateClosure3,temporalCapacity,temporalActuals,invoiceRead,ticketSurvey,inviteTicketSurvey,surveyView,recheckKyc} from './closure-pass3.mjs';
import {interactionKinds,validateInteractions,recordInteraction,interactionTimeline,reconcileCommission} from './closure-reconciliation.mjs';
import {capacityObjectiveDraft,proposeCost,decideCost,costView,marginRead} from './closure-lots.mjs';
import {recurringKinds,validateRecurring,recurringRevenue,matrixCapacity} from './d02-revenue-matrix.mjs';
import {completionD01Kinds,validateD01,matrixRead,contractRevenue,marketingMetrics,exportConfiguration,importConfiguration,checkImportedDependencies} from './d01-completion.mjs';
import {capacityKinds,validateCapacity,simulateCapacity} from './capacity-allocation.mjs';
import {duplicateKinds,validateDuplicates,duplicateCandidates} from './duplicate-detection.mjs';
import {myNaxaKinds,validateMyNaxa,readMyNaxaObservation} from './my-naxa-observation.mjs';
import {formulaKinds,validateFormula,simulateFormula} from './formula-studio.mjs';
import {pipelineKinds,validatePipelineEnrichment,readLinkedOpportunity,saveOpportunity,opportunityView,pipelineForecast} from './pipeline-enrichment.mjs';
import {reviewSourceKinds,validateReviewSource,bindingView,checkReviewBinding,attachReviewSource,requireReviewSource,certifyReviewSource} from './review-source.mjs';
import {evidenceKinds,validateEvidence,fieldEvidence,scoreEvidence} from './evidence-business.mjs';
import {crmCompletionKinds,validateCrmCompletion,siteRelationCommand,crmCompletionView,importPortfolio,exportPortfolio,checkImportReplay,configurationPreview} from './crm-completion.mjs';
import {governanceKinds,validateGovernance,organizationRead,recurringContract,contractScheduleView,organizationProjection,cohortProposalView,cohortProposalCommand,checkCohortProvision,provisionCohort} from './organization-contract.mjs';
import {residualKinds,validateResidual,reviewPolicyVisible,staffReviewView,checkStaffReview,staffReviewCommand,discountView,discountCommand} from './residual-business.mjs';
import {operationalKinds,validateOperational,appointmentCommand,documentDisposition,operationalView} from './operational-business.mjs';
import {completionKinds,validateCompletion,kycCommand,completionView,catalogueQuote,knowledgeSearch,reopenTicket} from './completion-business.mjs';
import {studioKinds,validateStudio,marketingConsent,audience,checkMarketingStage,stageMarketing,checkMarketingBatch,stageMarketingBatch,studioView,enrichedHealth,dashboardRead,organizationPreview,decisionBrief} from './studio-reference.mjs';
import {validateLifecyclePlan,readNativeProspect,importProspect,recordNativeQualification,applySuggestedSegment,onboardingCommand,healthRead,lifecycleView} from './customer-lifecycle.mjs';
import {validatePerformanceActions,checkAlertAccess,scenarioForecast,alertCommand,listAlerts} from './performance-actions.mjs';
import {validateSatisfaction,setSatisfactionConsent,checkSatisfactionConsent,recordSatisfaction,createRetentionTask,satisfactionView} from './customer-success.mjs';
import {validateQualification,validateTerritories,qualifyParty,routeTerritory,recordTerritoryResponse,crmDecisionView} from './crm-decision.mjs';
import {validateCrmCatalogue,crmActivity,crmActivityView} from './crm-activity.mjs';
import {validateCollectivePace,readCollectivePace} from './collective-pace-reference.mjs';
import {validatePaceConfig,readPersonalPace} from './personal-pace-reference.mjs';
import {validateProductReview,readProductReview} from './product-review-reference.mjs';
import {reportPdf} from './report-pdf-reference.mjs';
import {validateTraining,coachingView,coachingCommand,checkCoachingReplay,reportCsv,coachingSummary,compareReports} from './pilotage-reference.mjs';
import {validateAllocation,allocateCommission} from './commission-allocation.mjs';
import {estimateTieredCommission} from '../domain/tiered-commission.mjs';
import {planCustomer,reconcileJobs} from '../crm/customer-workflow.mjs';
import {loadCockpit} from '../bi/cockpit-model.mjs';
import {createHash} from 'node:crypto';
import {staffPortalCommand,staffPortalView,checkPortalStaffAccess} from './customer-portal.mjs';
import {partyAccess,changePortfolio,checkObjectCommand,delegationView,checkDelegationOwner,delegationCommand} from './portfolio-reference.mjs';
import {activeParty,mergeParties,restoreParty,partyTimeline,validateCalendar,workingDeadline,slaStatus} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const text=(x,max=200)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const money=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,39})$/.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,err='INVALID_INPUT')=>{if(!x)throw Error(err)};
const find=(rows,id)=>rows.find(x=>x.id===id);
const get=(rows,id)=>{const v=find(rows,id);need(v,'NOT_FOUND');return v};
const unique=(rows,id)=>need(!find(rows,id),'ALREADY_EXISTS');
const roles=['privacy-review','kyc-submit','kyc-review','crm','support','documents','config-author','config-approve','finance-estimate','finance-approve','portfolio-admin','coaching-admin','workflow','commercial','supervisor','manager','director'];
const kinds=[...closure3Kinds,...interactionKinds,...recurringKinds,...completionD01Kinds,...capacityKinds,...duplicateKinds,...myNaxaKinds,...formulaKinds,...financialPrivacyKinds,...pipelineKinds,...reviewSourceKinds,...evidenceKinds,...crmCompletionKinds,...governanceKinds,...residualKinds,...operationalKinds,...completionKinds,...studioKinds,'classification','onboarding','customer-lifecycle','performance-actions','satisfaction','crm-qualification','territory-routing','crm-catalogue','commission','commission-allocation','workflow','kpi','sla','training','product-review','personal-pace','collective-pace'];
const profileRoles=['commercial','supervisor','manager','director'];
export function emptyBusinessState(){return {parties:[],coachingPlans:[],portfolio:[],partyLinks:[],contacts:[],tickets:[],documents:[],policies:[],commissions:[],workflowRuns:[],journal:[]};}
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const fingerprint=x=>createHash('sha256').update(canonical(x)).digest('hex');
function authorize(ctx,cap){need(ctx.capabilities.includes(cap),'FORBIDDEN')}
function validateContext(ctx){need(id(ctx?.tenantId)&&id(ctx.workspaceId)&&id(ctx.actorId)&&iso(ctx.now)&&Array.isArray(ctx.capabilities)&&ctx.capabilities.every(x=>roles.includes(x)),'FORBIDDEN')}
function validateConfig(kind,v){
 if(closure3Kinds.includes(kind)){validateClosure3(kind,v);
 }else if(interactionKinds.includes(kind)){validateInteractions(kind,v);
 }else if(recurringKinds.includes(kind)){validateRecurring(kind,v);
 }else if(completionD01Kinds.includes(kind)){validateD01(kind,v);
 }else if(capacityKinds.includes(kind)){validateCapacity(kind,v);
 }else if(duplicateKinds.includes(kind)){validateDuplicates(kind,v);
 }else if(myNaxaKinds.includes(kind)){validateMyNaxa(kind,v);
 }else if(formulaKinds.includes(kind)){validateFormula(kind,v);
 }else if(financialPrivacyKinds.includes(kind)){validateFinancialPrivacy(kind,v);
 }else if(pipelineKinds.includes(kind)){validatePipelineEnrichment(kind,v);
 }else if(reviewSourceKinds.includes(kind)){validateReviewSource(kind,v);
 }else if(evidenceKinds.includes(kind)){validateEvidence(kind,v);
 }else if(crmCompletionKinds.includes(kind)){validateCrmCompletion(kind,v);
 }else if(governanceKinds.includes(kind)){validateGovernance(kind,v);
 }else if(residualKinds.includes(kind)){validateResidual(kind,v);
 }else if(operationalKinds.includes(kind)){validateOperational(kind,v);
 }else if(completionKinds.includes(kind)){validateCompletion(kind,v);
 }else if(studioKinds.includes(kind)){validateStudio(kind,v);
 }else if(kind==='classification'){
  need(exact(v,['pairs'])&&Array.isArray(v.pairs)&&v.pairs.length>0&&v.pairs.length<=200);const seen=new Set();for(const p of v.pairs){need(exact(p,['segmentId','territoryId'])&&id(p.segmentId)&&id(p.territoryId));const key=JSON.stringify([p.segmentId,p.territoryId]);need(!seen.has(key));seen.add(key)}
 }else if(kind==='onboarding'){
  need(exact(v,['productId','title','steps'])&&id(v.productId)&&text(v.title)&&Array.isArray(v.steps)&&v.steps.length>0&&v.steps.length<=50);const seen=new Set();for(const p of v.steps){need(exact(p,['id','label','dueMinutes'])&&id(p.id)&&!seen.has(p.id)&&text(p.label)&&uint(p.dueMinutes)&&p.dueMinutes>0&&p.dueMinutes<=525600);seen.add(p.id)}
 }else if(kind==='customer-lifecycle'){validateLifecyclePlan(v);
 }else if(kind==='performance-actions'){validatePerformanceActions(v);
 }else if(kind==='satisfaction'){validateSatisfaction(v);
 }else if(kind==='crm-qualification'){validateQualification(v);
 }else if(kind==='territory-routing'){validateTerritories(v);
 }else if(kind==='crm-catalogue'){validateCrmCatalogue(v);
 }else if(kind==='commission'){
  need(exact(v,['commercialId','productId','currency','rounding','bands','minimumNetCount','bonusMinor','bonusNetCount','capMinor','validFrom','validTo'])&&id(v.commercialId)&&id(v.productId)&&/^[A-Z]{3}$/.test(v.currency)&&iso(v.validFrom)&&(v.validTo===null||iso(v.validTo)&&Date.parse(v.validTo)-Date.parse(v.validFrom)>1));
  // Reuse the qualified estimator's full configuration validation with no fact.
  estimateTieredCommission({tenantId:'validation',commercialId:v.commercialId,productId:v.productId,periodStart:v.validFrom,periodEnd:new Date(Date.parse(v.validFrom)+1).toISOString(),asOf:new Date(Date.parse(v.validFrom)+1).toISOString(),knownAt:new Date(Date.parse(v.validFrom)+1).toISOString(),configuration:{tenantId:'validation',policyId:'validation',version:1,status:'published',...v},fact:null});
 }else if(kind==='collective-pace'){validateCollectivePace(v);
 }else if(kind==='personal-pace'){validatePaceConfig(v);
 }else if(kind==='product-review'){validateProductReview(v);
 }else if(kind==='training'){validateTraining(v);
 }else if(kind==='commission-allocation'){validateAllocation(v);
 }else if(kind==='workflow'){
  need(exact(v,['productId','validFrom','validTo','maxSourceAgeDays','rules'])&&id(v.productId)&&iso(v.validFrom)&&(v.validTo===null||iso(v.validTo)&&v.validFrom<v.validTo)&&uint(v.maxSourceAgeDays)&&Array.isArray(v.rules)&&v.rules.length>0&&v.rules.length<=100);
  const seen=new Set();for(const r of v.rules){need(exact(r,['ruleId','state','delayDays','channel','recipient'])&&id(r.ruleId)&&!seen.has(r.ruleId)&&['dormant','inactive'].includes(r.state)&&uint(r.delayDays)&&['internal','email','sms','whatsapp'].includes(r.channel)&&(r.channel==='internal'?['owner','supervisor'].includes(r.recipient):r.recipient==='customer'));seen.add(r.ruleId)}
 }else if(kind==='kpi'){
  need((exact(v,['profile','catalog'])||exact(v,['profile','catalog','schedule']))&&profileRoles.includes(v.profile)&&Array.isArray(v.catalog)&&v.catalog.length&&v.catalog.length<=32);
  if(Object.hasOwn(v,'schedule')){const q=v.schedule;need(exact(q,['anchor','intervalDays','format'])&&iso(q.anchor)&&uint(q.intervalDays)&&q.intervalDays>=1&&q.intervalDays<=366&&['pdf','csv'].includes(q.format));}
  const seen=new Set();for(const m of v.catalog){need(exact(m,['id','label','type','subjectId','scope'])&&id(m.id)&&!seen.has(m.id)&&text(m.label,120)&&['target','commission','score','lifecycle'].includes(m.type)&&id(m.subjectId)&&m.scope&&typeof m.scope==='object'&&!Array.isArray(m.scope)&&Object.entries(m.scope).every(([k,x])=>['organizationId','unitId','assignmentId','productId','territoryId','segmentId'].includes(k)&&id(x)));seen.add(m.id)}
 }else if(kind==='sla'){
  need((exact(v,['category','priority','responseMinutes','resolutionMinutes'])||exact(v,['category','priority','responseMinutes','resolutionMinutes','calendar']))&&id(v.category)&&id(v.priority)&&uint(v.responseMinutes)&&v.responseMinutes>0&&uint(v.resolutionMinutes)&&v.resolutionMinutes>=v.responseMinutes&&v.resolutionMinutes<=525600);if(Object.hasOwn(v,'calendar'))validateCalendar(v.calendar);
 }else throw Error('INVALID_CONFIGURATION');
}
function published(state,kind,policyId,version){const p=state.policies.find(x=>x.id===policyId&&x.version===version&&x.kind===kind&&x.status==='published');need(p,'CONFIGURATION_REQUIRED');const newer=state.policies.some(x=>x.id===p.id&&x.kind===kind&&x.status==='published'&&x.version>p.version);if(closure3Kinds.includes(kind)||interactionKinds.includes(kind)||recurringKinds.includes(kind)||completionD01Kinds.includes(kind)||capacityKinds.includes(kind)||duplicateKinds.includes(kind)||myNaxaKinds.includes(kind)||financialPrivacyKinds.includes(kind)||pipelineKinds.includes(kind)||reviewSourceKinds.includes(kind)||evidenceKinds.includes(kind)||crmCompletionKinds.includes(kind)||governanceKinds.includes(kind)||residualKinds.includes(kind)||operationalKinds.includes(kind)||completionKinds.includes(kind)||studioKinds.includes(kind)||kind==='classification'||kind==='onboarding'||kind==='customer-lifecycle'||kind==='performance-actions'||kind==='satisfaction'||kind==='crm-qualification'||kind==='territory-routing'||kind==='crm-catalogue'||kind==='sla'||kind==='kpi'||kind==='commission-allocation'||kind==='training'||kind==='product-review'||kind==='personal-pace'||kind==='collective-pace')need(!newer,'STALE_REVISION');return p}
function quoteTotal(lines){need(Array.isArray(lines)&&lines.length>0&&lines.length<=100);return lines.reduce((sum,l)=>{need(exact(l,['label','quantity','unitMinor'])&&text(l.label)&&uint(l.quantity)&&l.quantity>0&&money(l.unitMinor));return sum+BigInt(l.quantity)*BigInt(l.unitMinor)},0n).toString()}
function due(now,minutes){return new Date(Date.parse(now)+minutes*60000).toISOString()}
export function businessView(state,ctx){validateContext(ctx);const caps=ctx.capabilities,has=(...x)=>x.some(c=>caps.includes(c));
 const allowed=(partyId,cap)=>has(cap)&&partyAccess(state,ctx,partyId,cap);
 const visible=p=>['crm','support','documents','workflow'].some(cap=>allowed(p.id,cap))||ctx.accessMode==='scoped'&&['kyc-submit','kyc-review'].some(cap=>allowed(p.id,cap));
 return {ticketSurveys:surveyView(state,ctx),costDeclarations:costView(state,ctx),...staffPortalView(state,ctx),privacyCases:privacyView(state,ctx),...crmActivityView(state,ctx,x=>allowed(x,'crm')),...crmCompletionView(state,ctx,allowed),...crmDecisionView(state,x=>allowed(x,'crm')),...satisfactionView(state,ctx,x=>allowed(x,'crm')),...lifecycleView(state,x=>allowed(x,'crm'),ctx.now),...studioView(state,x=>allowed(x,'crm')),...completionView(state,ctx,allowed),...operationalView(state,ctx,allowed),organizationCohortProposals:cohortProposalView(state,ctx),staffReviews:staffReviewView(state,ctx),staffEvidenceBindings:bindingView(state,ctx,reviewPolicyVisible),contractSchedules:contractScheduleView(state,allowed),discountRequests:discountView(state,allowed),portfolioDelegations:delegationView(state,ctx),accessMode:ctx.accessMode??'workspace',
 portfolio:has('crm')?(state.portfolio??[]).filter(p=>allowed(p.partyId,'crm')).map(p=>has('portfolio-admin')?p:{partyId:p.partyId,ownerId:p.ownerId,revision:p.revision}):[],
 eligibleOwners:has('portfolio-admin')?(ctx.eligibleOwners??[]):[],
 coachingPlans:coachingView(state,ctx),eligibleLearners:has('coaching-admin')?(ctx.eligibleLearners??[]):[],
 parties:state.parties.filter(visible).map(p=>allowed(p.id,'crm')?p:({id:p.id,kind:p.kind,name:p.name})),contacts:state.contacts.filter(p=>allowed(p.partyId,'crm')),
 partyLinks:has('crm')?(state.partyLinks??[]).filter(p=>allowed(p.sourceId,'crm')&&allowed(p.targetId,'crm')):[],
 tickets:state.tickets.filter(t=>allowed(t.partyId,'support')).map(t=>({...t,sla:slaStatus(t,ctx.now)})),documents:state.documents.filter(d=>allowed(d.partyId,'documents')),
 policies:has('config-author','config-approve')?state.policies:[],
 availablePolicies:state.policies.filter(p=>p.status==='published'&&((p.kind==='temporal-capacity'&&ctx.accessMode==='scoped'&&has('config-author','config-approve'))||(p.kind==='invoice-source'&&ctx.accessMode==='scoped'&&has('documents'))||(p.kind==='ticket-survey'&&ctx.accessMode==='scoped'&&has('support'))||(p.kind==='interaction-catalogue'&&ctx.accessMode==='scoped'&&has('crm'))||(p.kind==='recurring-revenue'&&ctx.accessMode==='scoped'&&has('finance-estimate'))||(p.kind==='organization-matrix'&&ctx.accessMode==='scoped'&&has('config-author','config-approve'))||(p.kind==='capacity-allocation'&&ctx.accessMode==='scoped'&&has('config-author','config-approve'))||(p.kind==='duplicate-detection'&&ctx.accessMode==='scoped'&&has('crm'))||(p.kind==='my-naxa-observation'&&ctx.accessMode==='scoped'&&has(p.value.source==='portfolio'?'crm':'kyc-review'))||(p.kind==='quote-tax'&&has('documents'))||(p.kind==='opportunity-enrichment'&&has('crm'))||(evidenceKinds.includes(p.kind)&&has('commercial'))||(p.kind==='relationship-catalogue'&&has('crm'))||(p.kind==='organization-projection'&&has(p.value.profile))||(p.kind==='organization-assignments'&&has('config-author','config-approve'))||(p.kind==='contract-recurrence'&&has('documents'))||(p.kind==='staff-review'&&reviewPolicyVisible(state,ctx,p))||(p.kind==='discount-policy'&&has('documents'))||(p.kind==='portfolio-delegation'&&ctx.accessMode==='scoped'&&has('crm'))||(p.kind==='appointment-catalogue'&&has('crm'))||(p.kind==='document-retention'&&has('documents'))||(p.kind==='kyc-checklist'&&ctx.accessMode==='scoped'&&has('kyc-submit','kyc-review'))||(p.kind==='product-catalogue'&&has('documents'))||(p.kind==='support-knowledge'&&has('support'))||(['marketing-plan','health-enriched'].includes(p.kind)&&has('crm'))||(p.kind==='organization-plan'&&has('config-author','config-approve'))||(p.kind==='dashboard-layout'&&has(p.value.profile))||(['classification','onboarding','customer-lifecycle'].includes(p.kind)&&has('crm'))||(p.kind==='performance-actions'&&p.value.steps.some(x=>x.actorId===ctx.actorId&&has(x.profile)))||(p.kind==='satisfaction'&&has('crm'))||(p.kind==='crm-qualification'&&has('crm'))||(p.kind==='territory-routing'&&has('portfolio-admin')&&has('crm'))||(p.kind==='crm-catalogue'&&has('crm'))||(p.kind==='sla'&&has('support'))||(['commission','commission-allocation'].includes(p.kind)&&has('finance-estimate'))||(p.kind==='workflow'&&has('workflow'))||(['kpi','product-review','collective-pace'].includes(p.kind)&&has(p.value.profile))||(p.kind==='personal-pace'&&has('commercial'))||(p.kind==='training'&&has('coaching-admin')))).map(p=>({id:p.id,kind:p.kind,version:p.version,profile:['dashboard-layout','kpi','training','product-review','collective-pace'].includes(p.kind)?p.value.profile:null,...(p.kind==='performance-actions'?{assignedSteps:p.value.steps.map((x,i)=>({i,actorId:x.actorId,profile:x.profile})).filter(x=>x.actorId===ctx.actorId&&has(x.profile)).map(x=>x.i)}:{}),...(p.kind==='kpi'&&p.value.schedule?{schedule:p.value.schedule}:{}),...(['invoice-source','ticket-survey','interaction-catalogue','duplicate-detection','my-naxa-observation','quote-tax','relationship-catalogue','contract-recurrence','staff-review','discount-policy','portfolio-delegation','appointment-catalogue','document-retention','kyc-checklist','product-catalogue','marketing-plan','customer-lifecycle','satisfaction','crm-catalogue','crm-qualification','territory-routing'].includes(p.kind)?{catalogue:p.value}:{})})),
 commissions:has('finance-estimate','finance-approve')?state.commissions:[],
 workflowRuns:state.workflowRuns.filter(w=>allowed(w.partyId,'workflow')),capabilities:caps};}
export async function applyBusinessCommand(state,ctx,command,ports={}){
 validateContext(ctx);need(exact(command,['requestId','action','data'])&&id(command.requestId)&&id(command.action)&&command.data&&typeof command.data==='object'&&!Array.isArray(command.data));
 const d=command.data,a=command.action;
 const capability={
 'portal-share':'documents','portal-unshare':'documents','portal-request-reply':'support','portal-request-close':'support','coaching-summary':null,'coaching-reschedule':'coaching-admin','coaching-cancel':'coaching-admin','report-compare':null,'coaching-assign':'coaching-admin','coaching-submit':null,'coaching-approve':'coaching-admin','coaching-return':'coaching-admin','performance-alert-register':null,'performance-alert-update':null,'performance-alert-list':null,'performance-scenarios':null,'collective-pace-read':null,'personal-pace-read':'commercial','profile-cockpit':null,'product-review':null,'report-scheduled':null,'report-pdf':null,'report-export':null,'portfolio-transfer':'portfolio-admin','portfolio-share':'portfolio-admin','portfolio-revoke':'portfolio-admin','party-merge':'crm','party-restore':'crm','party-timeline':'crm','organization-cohort-propose':'config-author','organization-cohort-decide':'config-approve','organization-cohort-provision':'config-approve','organization-projection-read':null,'organization-active-read':null,'capacity-simulate':null,'temporal-capacity-simulate':null,'temporal-actuals-read':null,'ticket-survey-invite':'support','invoice-source-read':'documents','ticket-survey-record':'support','kyc-source-recheck':'kyc-review','capacity-objective-draft':null,'cost-propose':'finance-estimate','cost-decide':'finance-approve','margin-read':'finance-estimate','commission-reconcile-read':'finance-estimate','interaction-record':'crm','interaction-timeline':'crm','organization-matrix-read':null,'matrix-capacity-simulate':null,'recurring-revenue-read':'finance-estimate','contract-revenue-read':'documents','marketing-metrics':'crm','configuration-bundle-export':null,'configuration-bundle-import':'config-author','contract-schedule-create':'documents','policy-restore-draft':'config-author','staff-review-attach-source':null,'staff-review-submit':null,'staff-review-resubmit':null,'staff-review-decide':null,'staff-review-certify':null,'staff-review-dispute':null,'discount-request':'documents','discount-decide':'documents','delegation-create':'crm','delegation-revoke':'crm','appointment-create':'crm','appointment-update':'crm','document-disposition':'documents','kyc-submit':'kyc-submit','kyc-review':'kyc-review','tax-quote-preview':'documents','tax-quote-create':'documents','privacy-propose':'support','privacy-prepare-export':'support','privacy-decide':'privacy-review','catalogue-quote':'documents','knowledge-search':'support','ticket-reopen':'support','ticket-claim':'support','ticket-escalate':'support','document-decision':'documents','field-source-read':'commercial','score-source-read':'commercial','pipeline-forecast':'crm','formula-simulate':null,'opportunity-detail-save':'crm','opportunity-detail-read':'crm','site-save':'crm','relation-save':'crm','crm-import':'crm','crm-export':'crm','policy-preview':null,'party-create':'crm','contact-create':'crm','satisfaction-consent':'crm','satisfaction-record':'crm','retention-task':'crm','prospect-import':'crm','qualification-native':'crm','segment-suggested':'crm','party-classify':'crm','onboarding-submit':'crm','onboarding-approve':'crm','onboarding-return':'crm','onboarding-start':'crm','onboarding-update':'crm','marketing-consent':'crm','marketing-audience':'crm','marketing-stage':'crm','marketing-stage-batch':'crm','health-enriched-read':'crm','dashboard-layout-read':null,'organization-plan-preview':null,'integration-prospect-check':'crm','my-naxa-portfolio-read':'crm','my-naxa-kyc-read':'kyc-review','decision-brief':'crm','health-read':'crm','qualification-record':'crm','territory-route':'portfolio-admin','territory-response':'crm','duplicate-candidates':'crm','segment-set':'crm','task-create':'crm','task-update':'crm','party-note':'crm','ticket-create':'support','ticket-reply':'support','ticket-close':'support','document-draft':'documents','document-issue':'documents','policy-save':'config-author','policy-publish':'config-approve','commission-allocate':'finance-estimate','commission-adjust':'finance-estimate','commission-adjust-approve':'finance-approve','commission-estimate':'finance-estimate','commission-validate':'finance-approve','commission-contest':'finance-approve','workflow-simulate':'workflow','workflow-activate':'workflow','cockpit-read':null}[a];
 need(Object.hasOwn({'portal-share':1,'portal-unshare':1,'portal-request-reply':1,'portal-request-close':1,'coaching-summary':1,'coaching-reschedule':1,'coaching-cancel':1,'report-compare':1,'coaching-assign':1,'coaching-submit':1,'coaching-approve':1,'coaching-return':1,'performance-alert-register':1,'performance-alert-update':1,'performance-alert-list':1,'performance-scenarios':1,'collective-pace-read':1,'personal-pace-read':1,'profile-cockpit':1,'product-review':1,'report-scheduled':1,'report-pdf':1,'report-export':1,'portfolio-transfer':1,'portfolio-share':1,'portfolio-revoke':1,'party-merge':1,'party-restore':1,'party-timeline':1,'organization-cohort-propose':1,'organization-cohort-decide':1,'organization-cohort-provision':1,'organization-projection-read':1,'organization-active-read':1,'capacity-simulate':1,'temporal-capacity-simulate':1,'temporal-actuals-read':1,'ticket-survey-invite':1,'invoice-source-read':1,'ticket-survey-record':1,'kyc-source-recheck':1,'capacity-objective-draft':1,'cost-propose':1,'cost-decide':1,'margin-read':1,'commission-reconcile-read':1,'interaction-record':1,'interaction-timeline':1,'organization-matrix-read':1,'matrix-capacity-simulate':1,'recurring-revenue-read':1,'contract-revenue-read':1,'marketing-metrics':1,'configuration-bundle-export':1,'configuration-bundle-import':1,'contract-schedule-create':1,'policy-restore-draft':1,'staff-review-attach-source':1,'staff-review-submit':1,'staff-review-resubmit':1,'staff-review-decide':1,'staff-review-certify':1,'staff-review-dispute':1,'discount-request':1,'discount-decide':1,'delegation-create':1,'delegation-revoke':1,'appointment-create':1,'appointment-update':1,'document-disposition':1,'kyc-submit':1,'kyc-review':1,'tax-quote-preview':1,'tax-quote-create':1,'privacy-propose':1,'privacy-prepare-export':1,'privacy-decide':1,'catalogue-quote':1,'knowledge-search':1,'ticket-reopen':1,'ticket-claim':1,'ticket-escalate':1,'document-decision':1,'field-source-read':1,'score-source-read':1,'pipeline-forecast':1,'formula-simulate':1,'opportunity-detail-save':1,'opportunity-detail-read':1,'site-save':1,'relation-save':1,'crm-import':1,'crm-export':1,'policy-preview':1,'party-create':1,'contact-create':1,'satisfaction-consent':1,'satisfaction-record':1,'retention-task':1,'prospect-import':1,'qualification-native':1,'segment-suggested':1,'party-classify':1,'onboarding-submit':1,'onboarding-approve':1,'onboarding-return':1,'onboarding-start':1,'onboarding-update':1,'marketing-consent':1,'marketing-audience':1,'marketing-stage':1,'marketing-stage-batch':1,'health-enriched-read':1,'dashboard-layout-read':1,'organization-plan-preview':1,'integration-prospect-check':1,'my-naxa-portfolio-read':1,'my-naxa-kyc-read':1,'decision-brief':1,'health-read':1,'qualification-record':1,'territory-route':1,'territory-response':1,'duplicate-candidates':1,'segment-set':1,'task-create':1,'task-update':1,'party-note':1,'ticket-create':1,'ticket-reply':1,'ticket-close':1,'document-draft':1,'document-issue':1,'policy-save':1,'policy-publish':1,'commission-allocate':1,'commission-adjust':1,'commission-adjust-approve':1,'commission-estimate':1,'commission-validate':1,'commission-contest':1,'workflow-simulate':1,'workflow-activate':1,'cockpit-read':1},a));
 if(capability)authorize(ctx,capability);
 if(ctx.accessMode!==undefined)need(['workspace','scoped'].includes(ctx.accessMode),'FORBIDDEN');
 checkObjectCommand(state,ctx,a,d,capability);checkPortalStaffAccess(state,ctx,a,d);
 checkCoachingReplay(state,ctx,a,d);
 if(['party-classify','onboarding-start','onboarding-submit','onboarding-approve','onboarding-return'].includes(a)){need(id(d.partyId)&&partyAccess(state,ctx,d.partyId,'crm'),'FORBIDDEN');activeParty(state,d.partyId);if(['onboarding-submit','onboarding-approve','onboarding-return'].includes(a)){const row=(state.onboardingPlans??[]).find(p=>p.id===d.id&&p.partyId===d.partyId);need(row,'FORBIDDEN');published(state,'onboarding',row.policyId,row.version);}}

 if(['delegation-create','delegation-revoke','appointment-create','appointment-update','kyc-submit','kyc-review','catalogue-quote','marketing-consent','marketing-stage','health-enriched-read','integration-prospect-check','decision-brief','qualification-native','segment-suggested','onboarding-start','onboarding-update','health-read','satisfaction-consent','satisfaction-record','retention-task','qualification-record','territory-route','segment-set','task-create','task-update'].includes(a))activeParty(state,d.partyId);
 if(a==='duplicate-candidates'){const p=published(state,'duplicate-detection',d.policyId,d.version);return {state,result:duplicateCandidates(state,ctx,d,p),changed:false};}
 if(a==='territory-response'){need(ctx.accessMode==='scoped'&&(state.portfolio??[]).some(x=>x.partyId===d.partyId&&x.ownerId===ctx.actorId&&x.revision===d.expectedRevision),'FORBIDDEN');}
 if(a==='territory-route'){authorize(ctx,'crm');need(ctx.accessMode==='scoped','FORBIDDEN');}
 if(a==='party-timeline'){need(exact(d,['partyId'])&&id(d.partyId));const result=partyTimeline(state,d.partyId);const visible=x=>partyAccess(state,ctx,x,'crm');result.aliases=result.aliases.filter(x=>visible(x.id));result.contacts=result.contacts.filter(x=>visible(x.partyId));result.notes=result.notes.filter(x=>visible(x.partyId));const relationships=crmCompletionView(state,ctx,(id,cap)=>cap==='crm'&&visible(id));result.sites=relationships.partySites.filter(x=>x.partyId===d.partyId);result.relations=relationships.partyRelations.filter(x=>x.partyId===d.partyId||x.relatedPartyId===d.partyId);result.crmEvents=[...(ctx.accessMode==='scoped'?(state.crmInteractions??[]).filter(x=>x.partyId===d.partyId).map(x=>({type:'interaction',at:x.occurredAt,id:x.id,channelId:x.channelId,outcomeId:x.outcomeId,direction:x.direction,classification:x.classification})):[]),...(state.qualifications??[]).filter(x=>x.partyId===d.partyId).map(x=>({type:'qualification',at:x.assessedAt,id:x.id})),...(state.crmTasks??[]).filter(x=>x.partyId===d.partyId).map(x=>({type:'task',at:x.createdAt,id:x.id,status:x.status})),...(state.onboardingPlans??[]).filter(x=>x.partyId===d.partyId).map(x=>({type:'onboarding',at:x.startedAt??x.createdAt,id:x.id,status:x.status}))].sort((a,b)=>b.at.localeCompare(a.at));return {state,result,changed:false};}
 if(a==='collective-pace-read'){
  need(exact(d,['policyId','version','profile','asOf','knownAt'])&&id(d.policyId)&&uint(d.version)&&['supervisor','manager','director'].includes(d.profile)&&iso(d.asOf)&&iso(d.knownAt));
  authorize(ctx,d.profile);const p=published(state,'collective-pace',d.policyId,d.version);need(p.value.profile===d.profile,'FORBIDDEN');need(typeof ports.cascade==='function','DATA_UNAVAILABLE');
  return {state,result:await readCollectivePace({ctx,configuration:p.value,calendarId:p.id,calendarVersion:p.version,asOf:d.asOf,knownAt:d.knownAt,read:q=>ports.cascade(ctx,q)}),changed:false};
 }
 if(a==='personal-pace-read'){
  need(exact(d,['policyId','version','asOf','knownAt'])&&id(d.policyId)&&uint(d.version)&&iso(d.asOf)&&iso(d.knownAt));
  const p=published(state,'personal-pace',d.policyId,d.version);need(typeof ports.pace==='function','DATA_UNAVAILABLE');
  return {state,result:await readPersonalPace({ctx,configuration:p.value,calendarId:p.id,calendarVersion:p.version,asOf:d.asOf,knownAt:d.knownAt,read:ports.pace}),changed:false};
 }
 if(a==='product-review'||a==='profile-cockpit'){
  need(exact(d,['policyId','version','profile','asOf'])&&id(d.policyId)&&uint(d.version)&&profileRoles.includes(d.profile)&&iso(d.asOf)&&d.asOf<=ctx.now);authorize(ctx,d.profile);
  const p=published(state,'product-review',d.policyId,d.version);need(p.value.profile===d.profile,'FORBIDDEN');need(typeof ports.cascade==='function','DATA_UNAVAILABLE');
  return {state,result:await readProductReview({configuration:p.value,asOf:d.asOf,actorId:ctx.actorId,read:q=>ports.cascade(ctx,q),specialized:a==='profile-cockpit'}),changed:false};
 }
 if(a==='coaching-summary'){
  need(exact(d,[]));need(ctx.capabilities.some(x=>['coaching-admin','commercial','supervisor','manager','director'].includes(x)),'FORBIDDEN');
  return {state,result:coachingSummary(state,ctx),changed:false};
 }
 if(a==='report-compare'){
  need(exact(d,['policyId','version','profile','previousAsOf','asOf'])&&id(d.policyId)&&uint(d.version)&&profileRoles.includes(d.profile)&&iso(d.previousAsOf)&&iso(d.asOf)&&d.previousAsOf<d.asOf&&d.asOf<=ctx.now);
  authorize(ctx,d.profile);const p=published(state,'kpi',d.policyId,d.version);need(p.value.profile===d.profile,'FORBIDDEN');need(typeof ports.preview==='function','DATA_UNAVAILABLE');
  const previous=await loadCockpit({catalog:p.value.catalog,asOf:d.previousAsOf,preview:q=>ports.preview(ctx,q)}),current=await loadCockpit({catalog:p.value.catalog,asOf:d.asOf,preview:q=>ports.preview(ctx,q)});
  return {state,result:compareReports(previous,current),changed:false};
 }
 if(a==='report-scheduled'){
  need(exact(d,['policyId','version','profile','asOf'])&&id(d.policyId)&&uint(d.version)&&profileRoles.includes(d.profile)&&iso(d.asOf)&&d.asOf<=ctx.now);authorize(ctx,d.profile);
  const p=published(state,'kpi',d.policyId,d.version);need(p.value.profile===d.profile,'FORBIDDEN');const q=p.value.schedule;need(q,'CONFIGURATION_REQUIRED');
  const offset=Date.parse(d.asOf)-Date.parse(q.anchor);need(offset>=0&&offset%(q.intervalDays*86400000)===0&&d.asOf>=p.publishedAt,'INVALID_REPORT_SLOT');
  need(typeof ports.preview==='function','DATA_UNAVAILABLE');const cockpit=await loadCockpit({catalog:p.value.catalog,asOf:d.asOf,preview:x=>ports.preview(ctx,x)});
  return {state,result:{profile:d.profile,scheduledAt:d.asOf,delivery:'SELF_SERVICE',...(q.format==='pdf'?reportPdf(cockpit,d.profile):reportCsv(cockpit))},changed:false};
 }
 if(a==='cockpit-read'||a==='report-export'||a==='report-pdf'){
  need(exact(d,['policyId','version','profile','asOf'])&&id(d.policyId)&&uint(d.version)&&profileRoles.includes(d.profile)&&iso(d.asOf)&&d.asOf<=ctx.now);authorize(ctx,d.profile);
  const p=published(state,'kpi',d.policyId,d.version);need(p.value.profile===d.profile,'FORBIDDEN');need(typeof ports.preview==='function','DATA_UNAVAILABLE');
  const cockpit=await loadCockpit({catalog:p.value.catalog,asOf:d.asOf,preview:q=>ports.preview(ctx,q)});return {state,result:{profile:d.profile,...(a==='report-export'?reportCsv(cockpit):a==='report-pdf'?reportPdf(cockpit,d.profile):{status:'OK',...cockpit})},changed:false};
 }
 if(a==='satisfaction-record'||a==='retention-task'){const p=published(state,'satisfaction',d.policyId,d.version);checkSatisfactionConsent(state,d.partyId,p.value.productId);}
 let alertPolicy,alertSource;
 if(['performance-alert-register','performance-alert-update','performance-alert-list','performance-scenarios'].includes(a)){
  need(id(d.policyId)&&uint(d.version));alertPolicy=published(state,'performance-actions',d.policyId,d.version);
  const read=async(c,p,step,asOf,knownAt)=>{
   const v=p.value,cal=published(state,v.paceKind,v.pacePolicyId,v.paceVersion);
   if(v.paceKind==='personal-pace'){need(step.profile==='commercial'&&typeof ports.pace==='function','DATA_UNAVAILABLE');return readPersonalPace({ctx:c,configuration:cal.value,calendarId:cal.id,calendarVersion:cal.version,asOf,knownAt,read:ports.pace});}
   need(cal.value.profile===v.steps[0].profile,'CONFIGURATION_REQUIRED');need(typeof ports.cascade==='function','DATA_UNAVAILABLE');
   return readCollectivePace({ctx:c,configuration:{...cal.value,profile:step.profile},calendarId:cal.id,calendarVersion:cal.version,asOf,knownAt,read:q=>ports.cascade(c,q)});
  };
  if(a==='performance-alert-list')return {state,result:await listAlerts(state,ctx,d,alertPolicy,read),changed:false};
  alertSource=await checkAlertAccess(state,ctx,a,d,alertPolicy,read);
  if(a==='performance-scenarios')return {state,result:scenarioForecast(alertSource,alertPolicy),changed:false};
 }
 let nativeProspect;
 if(a==='prospect-import'||a==='qualification-native'){
  if(a==='prospect-import'){need(exact(d,['id','prospectId'])&&id(d.id));if(state.parties.some(x=>x.id===d.id))need(partyAccess(state,ctx,d.id,'crm'),'FORBIDDEN');}
  nativeProspect=await readNativeProspect(ctx,d,ports.prospect);
  if(a==='qualification-native')need((state.nativeProspectLinks??[]).some(x=>x.partyId===d.partyId&&x.prospectId===nativeProspect.id&&x.productId===nativeProspect.productId&&x.sourceEventId===nativeProspect.sourceEventId),'FORBIDDEN');
 }
 if(a==='health-read'){const p=published(state,'customer-lifecycle',d.policyId,d.version),sat=published(state,'satisfaction',p.value.satisfactionPolicyId,p.value.satisfactionVersion);return {state,result:healthRead(state,ctx,d,p,sat),changed:false};}
 let marketingPolicy,marketingCatalogue;
 if(a==='marketing-audience'||a==='marketing-stage'||a==='marketing-stage-batch'){
  marketingPolicy=published(state,'marketing-plan',d.policyId,d.version);const v=marketingPolicy.value;marketingCatalogue=published(state,'crm-catalogue',v.catalogue.id,v.catalogue.version);
  if(a==='marketing-audience')return {state,result:audience(state,ctx,d,marketingPolicy,marketingCatalogue,x=>partyAccess(state,ctx,x,'crm')),changed:false};
  if(a==='marketing-stage-batch')checkMarketingBatch(state,ctx,d,marketingPolicy,marketingCatalogue,x=>partyAccess(state,ctx,x,'crm'));else checkMarketingStage(state,d,marketingPolicy,marketingCatalogue);
 }
 if(a==='health-enriched-read'){
  need(exact(d,['partyId','policyId','version'])&&hasWorkflowAccess(),'FORBIDDEN');
  const p=published(state,'health-enriched',d.policyId,d.version),l=published(state,'customer-lifecycle',p.value.lifecycle.id,p.value.lifecycle.version),sat=published(state,'satisfaction',l.value.satisfactionPolicyId,l.value.satisfactionVersion);
  return {state,result:await enrichedHealth(state,ctx,d,p,l,sat,ports.customerContext),changed:false};
 }
 function hasWorkflowAccess(){return ctx.capabilities.includes('workflow')&&partyAccess(state,ctx,d.partyId,'workflow')}
 if(a==='dashboard-layout-read'){const p=published(state,'dashboard-layout',d.policyId,d.version),k=published(state,'kpi',p.value.kpi.id,p.value.kpi.version);return {state,result:await dashboardRead(ctx,d,p,k,typeof ports.preview==='function'?q=>ports.preview(ctx,q):null),changed:false};}
 if(a==='organization-plan-preview'){const p=published(state,'organization-plan',d.policyId,d.version);return {state,result:organizationPreview(ctx,d,p),changed:false};}
 if(a==='my-naxa-portfolio-read'||a==='my-naxa-kyc-read'){const p=published(state,'my-naxa-observation',d.policyId,d.version);return {state,result:await readMyNaxaObservation(state,ctx,d,p,ports.myNaxaObservation,a==='my-naxa-portfolio-read'?'portfolio':'kyc'),changed:false};}
 if(a==='integration-prospect-check'){
  need(exact(d,['partyId'])&&id(d.partyId));const link=(state.nativeProspectLinks??[]).find(x=>x.partyId===d.partyId);
  if(!link||typeof ports.prospect!=='function')return {state,result:{status:'DATA_UNAVAILABLE'},changed:false};
  const q=await readNativeProspect(ctx,{prospectId:link.prospectId},ports.prospect);
  need(q.productId===link.productId&&q.sourceEventId===link.sourceEventId,'FORBIDDEN');
  return {state,result:{status:'OK',classification:'REFERENCE_SOURCE_READ',productId:q.productId,prospectId:q.id,sourceEventId:q.sourceEventId,checkedAt:ctx.now},changed:false};
 }
 if(a==='decision-brief')return {state,result:decisionBrief(state,ctx,d),changed:false};
 if(a==='kyc-submit'||a==='kyc-review')need(ctx.accessMode==='scoped','FORBIDDEN');
 if(a==='knowledge-search'){const p=published(state,'support-knowledge',d.policyId,d.version);return {state,result:knowledgeSearch(ctx,d,p),changed:false};}
 if(a==='delegation-create'||a==='delegation-revoke')checkDelegationOwner(state,ctx,d);
 let reviewPolicy,discountPolicy,discountCatalogue;
 if(a.startsWith('staff-review-')){reviewPolicy=published(state,'staff-review',d.policyId,d.version);checkStaffReview(state,ctx,a,d,reviewPolicy);if(a==='staff-review-attach-source')checkReviewBinding(state,ctx,d,reviewPolicy);if(a==='staff-review-decide')requireReviewSource(state,reviewPolicy,d);}
 if(a==='discount-request'||a==='discount-decide'){if(a==='discount-decide')authorize(ctx,'finance-approve');activeParty(state,d.partyId);discountPolicy=published(state,'discount-policy',d.policyId,d.version);discountCatalogue=published(state,'product-catalogue',discountPolicy.value.catalogueId,discountPolicy.value.catalogueVersion);}
 if(a==='organization-projection-read'){const p=published(state,'organization-projection',d.policyId,d.version);return {state,result:await organizationProjection(state,ctx,d,p,ports.cascade),changed:false};}
 if(a==='matrix-capacity-simulate'){const p=published(state,'capacity-allocation',d.policyId,d.version),m=published(state,'organization-matrix',d.matrixId,d.matrixVersion);return {state,result:matrixCapacity(state,ctx,d,p,m),changed:false};}
 if(a==='recurring-revenue-read'){const p=published(state,'recurring-revenue',d.policyId,d.version);return {state,result:await recurringRevenue(ctx,d,p,ports.recurringRevenue),changed:false};}
 if(a==='organization-matrix-read'){const p=published(state,'organization-matrix',d.policyId,d.version);return {state,result:matrixRead(state,ctx,d,p),changed:false};}
 if(a==='contract-revenue-read')return {state,result:contractRevenue(state,ctx,d),changed:false};
 if(a==='marketing-metrics'){const p=published(state,'marketing-plan',d.policyId,d.version);return {state,result:marketingMetrics(state,ctx,d,p),changed:false};}
 if(a==='configuration-bundle-export')return {state,result:exportConfiguration(state,ctx,d),changed:false};
 if(a==='configuration-bundle-import')need(ctx.accessMode==='scoped','FORBIDDEN');
 if(a==='capacity-objective-draft'){const p=published(state,'capacity-allocation',d.policyId,d.version);return {state,result:capacityObjectiveDraft(state,ctx,d,p),changed:false};}
 if(a==='commission-reconcile-read')return {state,result:await reconcileCommission(state,ctx,d,ports.commissionPayments),changed:false};
 if(a==='interaction-timeline')return {state,result:interactionTimeline(state,ctx,d),changed:false};
 if(a==='interaction-record'){need(ctx.accessMode==='scoped'&&partyAccess(state,ctx,d.partyId,'crm'),'FORBIDDEN');published(state,'interaction-catalogue',d.policyId,d.version);}
 if(a==='margin-read')return {state,result:await marginRead(state,ctx,d,ports.project),changed:false};
 if(['cost-propose','cost-decide'].includes(a))need(ctx.accessMode==='scoped','FORBIDDEN');
 if(a==='temporal-actuals-read'){const p=published(state,'temporal-capacity',d.policyId,d.version);return {state,result:await temporalActuals(state,ctx,d,p,ports.project,ports.projectBatch),changed:false};}
 if(a==='ticket-survey-invite'){need(ctx.accessMode==='scoped','FORBIDDEN');published(state,'ticket-survey',d.policyId,d.version);}
 if(a==='temporal-capacity-simulate'){const p=published(state,'temporal-capacity',d.policyId,d.version);return {state,result:temporalCapacity(state,ctx,d,p),changed:false};}
 if(a==='invoice-source-read'){const p=published(state,'invoice-source',d.policyId,d.version);return {state,result:await invoiceRead(state,ctx,d,p,ports.invoiceSource),changed:false};}
 if(a==='kyc-source-recheck'){const p=published(state,'kyc-checklist',d.policyId,d.version);return {state,result:await recheckKyc(state,ctx,d,p,ports.kycEvidence),changed:false};}
 if(a==='ticket-survey-record'){need(ctx.accessMode==='scoped','FORBIDDEN');published(state,'ticket-survey',d.policyId,d.version);}
 if(a==='capacity-simulate'){const p=published(state,'capacity-allocation',d.policyId,d.version);return {state,result:simulateCapacity(state,ctx,d,p),changed:false};}
 if(a==='organization-active-read'){const p=published(state,'organization-assignments',d.policyId,d.version);return {state,result:organizationRead(state,ctx,d,p),changed:false};}
 if(a==='contract-schedule-create'){const doc=state.documents.find(x=>x.id===d.documentId&&x.version===d.documentVersion);need(doc&&partyAccess(state,ctx,doc.partyId,'documents'),'FORBIDDEN');activeParty(state,doc.partyId);}
 if(a==='site-save'||a==='relation-save'){activeParty(state,d.partyId);if(a==='relation-save'){activeParty(state,d.relatedPartyId);need(partyAccess(state,ctx,d.relatedPartyId,'crm'),'FORBIDDEN');}}
 if(a==='crm-import')checkImportReplay(state,ctx,d);
 if(a==='crm-export')return {state,result:exportPortfolio(state,ctx,d),changed:false};
 if(a==='policy-preview')return {state,result:configurationPreview(state,ctx,d,validateConfig),changed:false};
 if(a==='field-source-read'){const p=published(state,'field-source-report',d.policyId,d.version);return {state,result:await fieldEvidence(ctx,d,p,ports.collectEvidence),changed:false};}
 if(a==='score-source-read'){const p=published(state,'score-source-preview',d.policyId,d.version),k=published(state,'kpi',p.value.kpiId,p.value.kpiVersion);return {state,result:await scoreEvidence(ctx,d,p,k,typeof ports.preview==='function'?q=>ports.preview(ctx,q):null,ports.atomicScore,state),changed:false};}
 if(a==='formula-simulate')return {state,result:simulateFormula(state,ctx,d),changed:false};
 if(a==='pipeline-forecast'){const p=published(state,'opportunity-enrichment',d.policyId,d.version);return {state,result:await pipelineForecast(state,ctx,d,p,ports.opportunity),changed:false};}
 let opportunityPolicy,nativeOpportunity;
 if(a==='opportunity-detail-read'||a==='opportunity-detail-save'){opportunityPolicy=published(state,'opportunity-enrichment',d.policyId,d.version);nativeOpportunity=await readLinkedOpportunity(state,ctx,d,ports.opportunity);if(a==='opportunity-detail-read')return {state,result:opportunityView(state,ctx,d,opportunityPolicy,nativeOpportunity),changed:false};}
 let taxPolicy,taxCatalogue;
 if(a==='privacy-propose'||a==='privacy-prepare-export'||a==='privacy-decide')checkPrivacyAccess(state,ctx,a,d);
 if(a==='tax-quote-preview'||a==='tax-quote-create'){
  activeParty(state,d.partyId);taxPolicy=state.policies.find(x=>x.kind==='quote-tax'&&x.id===d.policyId&&x.version===d.version);need(taxPolicy,'CONFIGURATION_REQUIRED');
  if(a==='tax-quote-preview'&&taxPolicy.status==='draft')need(ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)),'FORBIDDEN');else taxPolicy=published(state,'quote-tax',d.policyId,d.version);
  taxCatalogue=published(state,'product-catalogue',taxPolicy.value.catalogueId,taxPolicy.value.catalogueVersion);
  if(a==='tax-quote-preview')return {state,result:taxQuote(state,ctx,d,taxPolicy,taxCatalogue,quoteTotal,false),changed:false};
 }
 let cohortPolicy;
 if(['organization-cohort-propose','organization-cohort-decide','organization-cohort-provision'].includes(a)){need(ctx.accessMode==='scoped','FORBIDDEN');cohortPolicy=published(state,'organization-projection',d.policyId,d.version);if(a==='organization-cohort-provision')checkCohortProvision(state,ctx,d,cohortPolicy);}
 const sig=fingerprint([a,d]),prior=state.journal.find(x=>x.requestId===command.requestId&&x.actorId===ctx.actorId);
 if(prior){need(prior.fingerprint===sig,'IDEMPOTENCY_CONFLICT');return {state,result:{...prior.result,replayed:true},changed:false}}
 const s=structuredClone(state);let result;
 switch(a){
 case 'portal-share':case 'portal-unshare':case 'portal-request-reply':case 'portal-request-close':{result=staffPortalCommand(s,ctx,a,d);break;}
 case 'coaching-assign':{const p=published(s,'training',d.policyId,d.version);result=coachingCommand(s,ctx,a,d,p);break;}
 case 'coaching-reschedule':case 'coaching-cancel':case 'coaching-submit':case 'coaching-approve':case 'coaching-return':{result=coachingCommand(s,ctx,a,d);break;}
 case 'portfolio-transfer':case 'portfolio-share':case 'portfolio-revoke':{result=changePortfolio(s,ctx,d,a);break;}
 case 'party-merge':{result=mergeParties(s,ctx,d);break;}
 case 'party-restore':{result=restoreParty(s,ctx,d);break;}
 case 'opportunity-detail-save':{result=saveOpportunity(s,ctx,d,opportunityPolicy,nativeOpportunity);break;}
 case 'site-save':case 'relation-save':{const p=published(s,'relationship-catalogue',d.policyId,d.version);result=siteRelationCommand(s,ctx,a,d,p);break;}
 case 'crm-import':{result=importPortfolio(s,ctx,d);break;}
 case 'party-create':{
  need(exact(d,['id','kind','name','sourceRef'])&&id(d.id)&&['person','organization'].includes(d.kind)&&text(d.name)&&(d.sourceRef===null||id(d.sourceRef)));unique(s.parties,d.id);
  if(d.sourceRef!==null)need(!s.parties.some(x=>x.sourceRef===d.sourceRef),'DUPLICATE_SOURCE');
  const x={...d,createdAt:ctx.now,createdBy:ctx.actorId,notes:[]};s.parties.push(x);if(ctx.accessMode==='scoped'){(s.portfolio??=[]).push({partyId:x.id,ownerId:ctx.actorId,sharedWith:[],revision:1,history:[{action:'created',by:ctx.actorId,at:ctx.now,revision:1}]});}result={status:'CREATED',id:x.id};break;}
 case 'contact-create':{
  need(exact(d,['id','partyId','name','email','phone'])&&id(d.id)&&id(d.partyId)&&text(d.name)&&(d.email===null||text(d.email,254)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))&&(d.phone===null||typeof d.phone==='string'&&/^\+[1-9]\d{7,14}$/.test(d.phone)));activeParty(s,d.partyId);unique(s.contacts,d.id);s.contacts.push({...d,createdAt:ctx.now});result={status:'CREATED',id:d.id};break;}
 case 'performance-alert-register':case 'performance-alert-update':{result=alertCommand(s,ctx,a,d,alertPolicy,alertSource);if(result.status==='NO_ALERT')return {state,result,changed:false};break;}
 case 'satisfaction-consent':{result=setSatisfactionConsent(s,ctx,d);break;}
 case 'satisfaction-record':{const p=published(s,'satisfaction',d.policyId,d.version);result=recordSatisfaction(s,ctx,d,p);break;}
 case 'retention-task':{const p=published(s,'satisfaction',d.policyId,d.version),f=p.value.followUp,catalogue=published(s,'crm-catalogue',f.catalogueId,f.catalogueVersion);result=createRetentionTask(s,ctx,d,p,catalogue);break;}
 case 'marketing-consent':{result=marketingConsent(s,ctx,d);break;}
 case 'marketing-stage-batch':{result=stageMarketingBatch(s,ctx,d,marketingPolicy,marketingCatalogue,x=>partyAccess(s,ctx,x,'crm'));break;}
 case 'marketing-stage':{result=stageMarketing(s,ctx,d,marketingPolicy,marketingCatalogue);break;}
 case 'prospect-import':{result=importProspect(s,ctx,d,nativeProspect);break;}
 case 'qualification-native':{const p=published(s,'crm-qualification',d.policyId,d.version);result=recordNativeQualification(s,ctx,d,p,nativeProspect);break;}
 case 'segment-suggested':{const p=published(s,'crm-qualification',d.policyId,d.version),c=published(s,'crm-catalogue',d.catalogueId,d.catalogueVersion);result=applySuggestedSegment(s,ctx,d,p,c);break;}
 case 'party-classify':{
  need(exact(d,['partyId','policyId','version','segmentId','territoryId','expectedRevision','reason'])&&[d.partyId,d.policyId,d.segmentId,d.territoryId].every(id)&&uint(d.version)&&uint(d.expectedRevision)&&text(d.reason,500));
  const p=activeParty(s,d.partyId),rule=published(s,'classification',d.policyId,d.version);need(rule.value.pairs.some(x=>x.segmentId===d.segmentId&&x.territoryId===d.territoryId),'CONFIGURATION_REQUIRED');
  need((p.classification?.revision??0)===d.expectedRevision,'STALE_REVISION');const previous=p.classification??null;const next={segmentId:d.segmentId,territoryId:d.territoryId,policyId:rule.id,version:rule.version,revision:d.expectedRevision+1};
  p.classification=next;(p.classificationHistory??=[]).push({previous,next,actorId:ctx.actorId,at:ctx.now,reason:d.reason});result={status:'UPDATED',id:p.id,revision:next.revision};break;}
 case 'onboarding-start':{
  const lifecycle=s.policies.find(x=>x.id===d.policyId&&x.version===d.version&&x.kind==='customer-lifecycle');if(lifecycle){result=onboardingCommand(s,ctx,a,d,published(s,'customer-lifecycle',d.policyId,d.version));break;}
  need(exact(d,['id','partyId','policyId','version'])&&[d.id,d.partyId,d.policyId].every(id)&&uint(d.version));const p=published(s,'onboarding',d.policyId,d.version),plans=s.onboardingPlans??=[];unique(plans,d.id);
  need(!plans.some(x=>x.partyId===d.partyId&&x.productId===p.value.productId&&x.status==='active'),'ALREADY_EXISTS');
  plans.push({id:d.id,partyId:d.partyId,productId:p.value.productId,title:p.value.title,policyId:p.id,version:p.version,status:'active',revision:1,startedAt:ctx.now,createdAt:ctx.now,createdBy:ctx.actorId,steps:p.value.steps.map(t=>({id:t.id,label:t.label,dueAt:due(ctx.now,t.dueMinutes),status:'pending'})),history:[]});
  result={status:'STARTED',id:d.id,revision:1};break;}
 case 'onboarding-submit':case 'onboarding-approve':case 'onboarding-return':{
  need(exact(d,['id','partyId','stepId','expectedRevision','evidenceRef'])&&[d.id,d.partyId,d.stepId,d.evidenceRef].every(id)&&uint(d.expectedRevision));const p=get(s.onboardingPlans??[],d.id);need(p.partyId===d.partyId,'FORBIDDEN');need(p.revision===d.expectedRevision,'STALE_REVISION');need(p.status==='active','INVALID_TRANSITION');const t=get(p.steps,d.stepId);
  if(a==='onboarding-submit'){need(['pending','returned'].includes(t.status),'INVALID_TRANSITION');t.status='submitted';t.submittedBy=ctx.actorId;t.evidenceRef=d.evidenceRef;t.submittedAt=ctx.now;}
  else{need(t.status==='submitted','INVALID_TRANSITION');need(t.submittedBy!==ctx.actorId,'SELF_APPROVAL');t.status=a==='onboarding-approve'?'approved':'returned';t.reviewedBy=ctx.actorId;t.reviewedAt=ctx.now;}
  p.revision++;p.history.push({action:a,stepId:t.id,actorId:ctx.actorId,at:ctx.now,evidenceRef:d.evidenceRef,revision:p.revision});if(p.steps.every(t=>t.status==='approved')){p.status='completed';p.completedAt=ctx.now;}
  result={status:p.status==='completed'?'COMPLETED':t.status.toUpperCase(),id:p.id,revision:p.revision};break;}
 case 'onboarding-update':{const p=published(s,'customer-lifecycle',d.policyId,d.version);result=onboardingCommand(s,ctx,a,d,p);break;}
 case 'qualification-record':{const p=published(s,'crm-qualification',d.policyId,d.version);result=qualifyParty(s,ctx,d,p);break;}
 case 'territory-response':{result=recordTerritoryResponse(s,ctx,d);break;}
 case 'territory-route':{const p=published(s,'territory-routing',d.policyId,d.version);result=routeTerritory(s,ctx,d,p);break;}
 case 'segment-set':case 'task-create':{const p=published(s,'crm-catalogue',d.policyId,d.version);result=crmActivity(s,ctx,a,d,p);break;}
 case 'task-update':{result=crmActivity(s,ctx,a,d);break;}
 case 'party-note':{
  need(exact(d,['partyId','note'])&&id(d.partyId)&&text(d.note,2000));const p=activeParty(s,d.partyId);p.notes.push({note:d.note,actorId:ctx.actorId,at:ctx.now});result={status:'RECORDED',id:p.id};break;}
 case 'policy-restore-draft':{
  need(exact(d,['id','sourceVersion','newVersion','reason'])&&id(d.id)&&uint(d.sourceVersion)&&uint(d.newVersion)&&text(d.reason,500));
  const related=s.policies.filter(x=>x.id===d.id),p=related.find(x=>x.version===d.sourceVersion&&x.status==='published');
  need(p&&!['commission','workflow'].includes(p.kind),'CONFIGURATION_REQUIRED');
  need(d.newVersion===1+Math.max(0,...related.map(x=>x.version))&&related.some(x=>x.status==='published'&&x.version>p.version),'STALE_REVISION');validateConfig(p.kind,p.value);
  s.policies.push({id:p.id,kind:p.kind,version:d.newVersion,value:structuredClone(p.value),status:'draft',author:ctx.actorId,createdAt:ctx.now,restoredFrom:p.version,restoreReason:d.reason});result={status:'DRAFT',id:p.id,version:d.newVersion};break;}
 case 'organization-cohort-propose':case 'organization-cohort-decide':{result=cohortProposalCommand(s,ctx,a,d,cohortPolicy);break;}
 case 'organization-cohort-provision':{result=await provisionCohort(s,ctx,d,cohortPolicy,ports.provisionCohort);break;}
 case 'contract-schedule-create':{const p=published(s,'contract-recurrence',d.policyId,d.version);result=recurringContract(s,ctx,d,p);break;}
 case 'ticket-survey-invite':{const p=published(s,'ticket-survey',d.policyId,d.version);result=inviteTicketSurvey(s,ctx,d,p);break;}
 case 'ticket-survey-record':{const p=published(s,'ticket-survey',d.policyId,d.version);result=ticketSurvey(s,ctx,d,p);break;}
 case 'interaction-record':{const p=published(s,'interaction-catalogue',d.policyId,d.version);result=recordInteraction(s,ctx,d,p);break;}
 case 'cost-propose':{result=proposeCost(s,ctx,d);break;}
 case 'cost-decide':{result=decideCost(s,ctx,d);break;}
 case 'configuration-bundle-import':{result=importConfiguration(s,ctx,d,validateConfig);break;}
 case 'policy-save':{
  need(exact(d,['id','kind','version','value'])&&id(d.id)&&kinds.includes(d.kind)&&uint(d.version)&&d.version>0);validateConfig(d.kind,d.value);
  const related=s.policies.filter(p=>p.id===d.id);need(related.every(p=>p.kind===d.kind)&&d.version===1+Math.max(0,...related.map(p=>p.version)),'STALE_REVISION');
  s.policies.push({...d,status:'draft',author:ctx.actorId,createdAt:ctx.now});result={status:'DRAFT',id:d.id,version:d.version};break;}
 case 'policy-publish':{
  need(exact(d,['id','version'])&&id(d.id)&&uint(d.version));const p=s.policies.find(x=>x.id===d.id&&x.version===d.version);need(p,'NOT_FOUND');need(p.status==='draft','ALREADY_PUBLISHED');need(p.author!==ctx.actorId,'SELF_APPROVAL');checkImportedDependencies(s,p);if(p.kind==='commission'||p.kind==='workflow'){
   const scope=x=>p.kind==='commission'?x.value.commercialId===p.value.commercialId&&x.value.productId===p.value.productId&&x.value.currency===p.value.currency:x.value.productId===p.value.productId;
   need(!s.policies.some(x=>x!==p&&x.kind===p.kind&&x.status==='published'&&scope(x)&&(x.value.validTo===null||p.value.validFrom<x.value.validTo)&&(p.value.validTo===null||x.value.validFrom<p.value.validTo)),'PUBLICATION_CONFLICT');
  }
  p.status='published';p.approvedBy=ctx.actorId;p.publishedAt=ctx.now;result={status:'PUBLISHED',id:d.id,version:d.version};break;}
 case 'staff-review-attach-source':{result=await attachReviewSource(s,ctx,d,reviewPolicy,ports);break;}
 case 'staff-review-certify':{result=certifyReviewSource(s,ctx,d,reviewPolicy);break;}
 case 'staff-review-submit':case 'staff-review-resubmit':case 'staff-review-decide':case 'staff-review-dispute':{result=staffReviewCommand(s,ctx,a,d,reviewPolicy);break;}
 case 'discount-request':case 'discount-decide':{result=discountCommand(s,ctx,a,d,discountPolicy,discountCatalogue,quoteTotal);break;}
 case 'delegation-create':{const p=published(s,'portfolio-delegation',d.policyId,d.version);result=delegationCommand(s,ctx,a,d,p);break;}
 case 'delegation-revoke':{result=delegationCommand(s,ctx,a,d);break;}
 case 'appointment-create':case 'appointment-update':{const p=published(s,'appointment-catalogue',d.policyId,d.version);result=appointmentCommand(s,ctx,a,d,p);break;}
 case 'document-disposition':{const p=published(s,'document-retention',d.policyId,d.version);result=documentDisposition(s,ctx,a,d,p);break;}
 case 'kyc-submit':case 'kyc-review':{const p=published(s,'kyc-checklist',d.policyId,d.version);result=await kycCommand(s,ctx,a,d,p,ports.kycEvidence);break;}
 case 'privacy-propose':case 'privacy-prepare-export':case 'privacy-decide':{result=privacyCommand(s,ctx,a,d);break;}
 case 'tax-quote-create':{result=taxQuote(s,ctx,d,taxPolicy,taxCatalogue,quoteTotal,true);break;}
 case 'catalogue-quote':{const p=published(s,'product-catalogue',d.policyId,d.version);result=catalogueQuote(s,ctx,d,p,quoteTotal);break;}
 case 'ticket-reopen':{const p=published(s,'sla',d.policyId,d.version);result=reopenTicket(s,ctx,d,p);break;}
 case 'ticket-create':{
  need(exact(d,['id','partyId','subject','category','priority','policyId','version'])&&id(d.id)&&id(d.partyId)&&text(d.subject)&&id(d.category)&&id(d.priority)&&id(d.policyId)&&uint(d.version));activeParty(s,d.partyId);unique(s.tickets,d.id);
  const p=published(s,'sla',d.policyId,d.version);need(p.value.category===d.category&&p.value.priority===d.priority,'CONFIGURATION_REQUIRED');
  s.tickets.push({...d,status:'open',createdAt:ctx.now,responseDueAt:p.value.calendar?workingDeadline(p.value.calendar,ctx.now,p.value.responseMinutes):due(ctx.now,p.value.responseMinutes),resolutionDueAt:p.value.calendar?workingDeadline(p.value.calendar,ctx.now,p.value.resolutionMinutes):due(ctx.now,p.value.resolutionMinutes),messages:[],assigneeId:null,escalations:[]});result={status:'CREATED',id:d.id};break;}
 case 'ticket-claim':{
  need(exact(d,['id'])&&id(d.id));const t=get(s.tickets,d.id);need(t.status==='open','TICKET_CLOSED');need(!t.assigneeId||t.assigneeId===ctx.actorId,'ALREADY_ASSIGNED');t.assigneeId=ctx.actorId;t.assignedAt=ctx.now;result={status:'ASSIGNED',id:t.id};break;}
 case 'ticket-escalate':{
  need(exact(d,['id','reason'])&&id(d.id)&&text(d.reason));const t=get(s.tickets,d.id);need(t.status==='open','TICKET_CLOSED');const sla=slaStatus(t,ctx.now),missed=Object.keys(sla).filter(k=>sla[k]==='BREACHED');
  need(missed.length>0,'SLA_NOT_BREACHED');const history=t.escalations??=[];
  const fresh=missed.filter(k=>!history.some(x=>x.dimension===k));need(fresh.length>0,'ALREADY_ESCALATED');
  for(const dimension of fresh)history.push({dimension,reason:d.reason,actorId:ctx.actorId,at:ctx.now});t.escalations=history;result={status:'ESCALATED',id:t.id,dimensions:fresh};break;}
 case 'ticket-reply':{
  need(exact(d,['id','body'])&&id(d.id)&&text(d.body,4000));const t=get(s.tickets,d.id);need(t.status==='open','TICKET_CLOSED');t.messages.push({body:d.body,actorId:ctx.actorId,at:ctx.now});t.firstResponseAt??=ctx.now;result={status:'RECORDED',id:d.id};break;}
 case 'ticket-close':{
  need(exact(d,['id','reason'])&&id(d.id)&&text(d.reason));const t=get(s.tickets,d.id);need(t.status==='open','TICKET_CLOSED');t.status='closed';t.closedAt=ctx.now;t.closeReason=d.reason;result={status:'CLOSED',id:d.id};break;}
 case 'document-draft':{
  need(exact(d,['id','partyId','kind','version','title','currency','lines'])&&id(d.id)&&id(d.partyId)&&['quote','contract'].includes(d.kind)&&uint(d.version)&&d.version>0&&text(d.title)&&/^[A-Z]{3}$/.test(d.currency));activeParty(s,d.partyId);
  const related=s.documents.filter(x=>x.id===d.id);need(related.every(x=>x.partyId===d.partyId&&x.kind===d.kind)&&d.version===1+Math.max(0,...related.map(x=>x.version)),'STALE_REVISION');
  const totalMinor=quoteTotal(d.lines);s.documents.push({...d,totalMinor,status:'draft',createdAt:ctx.now,createdBy:ctx.actorId});result={status:'DRAFT',id:d.id,version:d.version,totalMinor};break;}
 case 'document-issue':{
  need(exact(d,['id','version'])&&id(d.id)&&uint(d.version));const doc=s.documents.find(x=>x.id===d.id&&x.version===d.version);need(doc,'NOT_FOUND');need(doc.status==='draft','ALREADY_ISSUED');const manifest=typeof ports.attachmentManifest==='function'?await ports.attachmentManifest(ctx,doc):[];need(Array.isArray(manifest),'DATA_UNAVAILABLE');doc.attachmentManifest=manifest;doc.digestVersion=2;doc.status='issued';doc.issuedAt=ctx.now;doc.issuedBy=ctx.actorId;doc.issuedDigest=fingerprint([ctx.tenantId,ctx.workspaceId,doc.id,doc.version,doc.partyId,doc.kind,doc.title,doc.currency,doc.lines,doc.totalMinor,doc.issuedAt,manifest]);result={status:'ISSUED',id:d.id,version:d.version};break;}
 case 'document-decision':{
  need(exact(d,['id','version','decision','evidenceRef'])&&id(d.id)&&uint(d.version)&&['accepted','declined'].includes(d.decision)&&id(d.evidenceRef));
  const doc=s.documents.find(x=>x.id===d.id&&x.version===d.version);need(doc,'NOT_FOUND');need(doc.kind==='quote'&&doc.status==='issued'&&doc.issuedDigest,'INVALID_TRANSITION');
  need(doc.issuedBy!==ctx.actorId,'SELF_APPROVAL');doc.status=d.decision;doc.decision={recordedBy:ctx.actorId,at:ctx.now,evidenceRef:d.evidenceRef,digest:doc.issuedDigest,classification:'MANUAL_RECORDED_DECISION'};
  result={status:d.decision.toUpperCase(),id:d.id,version:d.version};break;}
 case 'commission-estimate':{
  need(exact(d,['id','policyId','version','periodStart','periodEnd','asOf','knownAt'])&&id(d.id)&&id(d.policyId)&&uint(d.version)&&[d.periodStart,d.periodEnd,d.asOf,d.knownAt].every(iso)&&d.knownAt<=ctx.now);unique(s.commissions,d.id);
  const p=published(s,'commission',d.policyId,d.version),v=p.value;need(typeof ports.project==='function','DATA_UNAVAILABLE');
  const q={tenantId:ctx.tenantId,commercialId:v.commercialId,productId:v.productId,periodStart:d.periodStart,periodEnd:d.periodEnd,asOf:d.asOf,knownAt:d.knownAt};
  const fact=await ports.project(ctx,{...q,currency:v.currency});const estimate=estimateTieredCommission({...q,configuration:{tenantId:ctx.tenantId,policyId:p.id,version:p.version,status:'published',...v},fact:fact?.status==='OK'?{...fact,periodStart:q.periodStart,periodEnd:q.periodEnd,asOf:q.asOf,knownAt:q.knownAt}:fact});
  need(estimate.status==='OK',estimate.status);need(!s.commissions.some(x=>x.commercialId===v.commercialId&&x.productId===v.productId&&x.estimate.periodStart<d.periodEnd&&d.periodStart<x.estimate.periodEnd&&x.estimate.currency===v.currency),'PERIOD_ALREADY_ESTIMATED');
  s.commissions.push({id:d.id,commercialId:v.commercialId,productId:v.productId,status:'estimated',estimate,estimatedBy:ctx.actorId,estimatedAt:ctx.now,history:[]});result={status:'ESTIMATED',id:d.id,estimate};break;}
 case 'commission-allocate':{
  need(exact(d,['id','policyId','version'])&&id(d.id)&&id(d.policyId)&&uint(d.version));const item=get(s.commissions,d.id);
  need(['estimated','validated'].includes(item.status)&&!item.pendingAdjustment,'INVALID_TRANSITION');
  need(!(item.allocations??[]).some(x=>x.status==='preview'),'ALREADY_ALLOCATED');
  const p=published(s,'commission-allocation',d.policyId,d.version);
  const allocation=allocateCommission({commercialId:item.commercialId,productId:item.productId,estimate:item.estimate,configuration:p.value});
  (item.allocations??=[]).push({policyId:p.id,version:p.version,status:'preview',at:ctx.now,actorId:ctx.actorId,estimateCoverage:item.estimate.coverageId,allocation});
  result={status:'ALLOCATION_PREVIEW',id:item.id,allocation};break;}
 case 'commission-adjust':{
  need(exact(d,['id','adjustmentId','asOf','knownAt','reason'])&&id(d.id)&&id(d.adjustmentId)&&iso(d.asOf)&&iso(d.knownAt)&&d.knownAt<=ctx.now&&text(d.reason,500));
  const item=get(s.commissions,d.id),old=item.estimate;need(['validated','contested'].includes(item.status)&&!item.pendingAdjustment,'INVALID_TRANSITION');
  need(!(item.adjustments??[]).some(x=>x.id===d.adjustmentId),'ALREADY_EXISTS');
  need(d.asOf>=old.asOf&&d.knownAt>old.knownAt&&d.asOf<=d.knownAt,'STALE_REVISION');
  const p=published(s,'commission',old.policyId,old.policyVersion),v=p.value;
  need(v.commercialId===item.commercialId&&v.productId===item.productId&&v.currency===old.currency,'INVALID_COMMISSION_CONFIGURATION');
  need(typeof ports.project==='function','DATA_UNAVAILABLE');
  const q={tenantId:ctx.tenantId,commercialId:item.commercialId,productId:item.productId,periodStart:old.periodStart,periodEnd:old.periodEnd,asOf:d.asOf,knownAt:d.knownAt};
  const fact=await ports.project(ctx,{...q,currency:v.currency});
  const next=estimateTieredCommission({...q,configuration:{tenantId:ctx.tenantId,policyId:p.id,version:p.version,status:'published',...v},fact:fact?.status==='OK'?{...fact,periodStart:q.periodStart,periodEnd:q.periodEnd,asOf:q.asOf,knownAt:q.knownAt}:fact});
  need(next.status==='OK',next.status);need(next.coverageId!==old.coverageId,'STALE_REVISION');
  const adjustment={id:d.adjustmentId,reason:d.reason,proposedBy:ctx.actorId,proposedAt:ctx.now,previous:structuredClone(old),next,deltaMinor:(BigInt(next.estimatedMinor)-BigInt(old.estimatedMinor)).toString(),status:'pending'};
  item.pendingAdjustment=adjustment;result={status:'ADJUSTMENT_PENDING',id:item.id,adjustmentId:adjustment.id,deltaMinor:adjustment.deltaMinor};break;}
 case 'commission-adjust-approve':{
  need(exact(d,['id','adjustmentId','decision','reason'])&&id(d.id)&&id(d.adjustmentId)&&['approve','reject'].includes(d.decision)&&text(d.reason,500));
  const item=get(s.commissions,d.id),adj=item.pendingAdjustment;need(adj&&adj.id===d.adjustmentId,'STALE_REVISION');need(adj.proposedBy!==ctx.actorId&&item.estimatedBy!==ctx.actorId,'SELF_APPROVAL');
  adj.status=d.decision==='approve'?'approved':'rejected';adj.decidedBy=ctx.actorId;adj.decidedAt=ctx.now;adj.decisionReason=d.reason;
  if(d.decision==='approve'){item.estimate=adj.next;item.status='validated';for(const row of item.allocations??[])if(row.status==='preview'){row.status='superseded';row.supersededBy=adj.id}}
  (item.adjustments??=[]).push(adj);delete item.pendingAdjustment;result={status:adj.status.toUpperCase(),id:item.id,adjustmentId:adj.id};break;}
 case 'commission-validate':case 'commission-contest':{
  need(exact(d,['id','reason'])&&id(d.id)&&text(d.reason));const c=get(s.commissions,d.id);need(c.estimatedBy!==ctx.actorId,'SELF_APPROVAL');need(!c.pendingAdjustment,'INVALID_TRANSITION');
  need(a==='commission-validate'?c.status==='estimated':['estimated','validated'].includes(c.status),'INVALID_TRANSITION');c.status=a==='commission-validate'?'validated':'contested';c.history.push({status:c.status,reason:d.reason,actorId:ctx.actorId,at:ctx.now});result={status:c.status.toUpperCase(),id:d.id};break;}
 case 'workflow-activate':{
  need(exact(d,['id','partyId','policyId','version'])&&[d.id,d.partyId,d.policyId].every(id)&&uint(d.version));unique(s.workflowRuns,d.id);activeParty(s,d.partyId);
  const p=published(s,'workflow',d.policyId,d.version),v=p.value;need(ctx.now>=v.validFrom&&(v.validTo===null||ctx.now<v.validTo),'CONFIGURATION_REQUIRED');need(typeof ports.activateWorkflow==='function','DATA_UNAVAILABLE');
  const rules=v.rules.map(r=>({tenantId:ctx.tenantId,version:p.version,productId:v.productId,status:'published',validFrom:v.validFrom,validTo:v.validTo,...r}));
  const staged=await ports.activateWorkflow(ctx,{partyId:d.partyId,productId:v.productId,policyId:p.id,version:p.version,rules,maxSourceAgeDays:v.maxSourceAgeDays});
  need(staged&&staged.status!=='FORBIDDEN_OR_MISSING','FORBIDDEN');
  s.workflowRuns.push({id:d.id,partyId:d.partyId,policyId:p.id,version:p.version,asOf:ctx.now,status:'STAGED',staged});
  result={status:'STAGED',id:d.id,reconciliation:staged};break;}
 case 'workflow-simulate':{
  need(exact(d,['id','partyId','policyId','version','asOf'])&&[d.id,d.partyId,d.policyId].every(id)&&uint(d.version)&&iso(d.asOf)&&d.asOf<=ctx.now);unique(s.workflowRuns,d.id);activeParty(s,d.partyId);
  const p=published(s,'workflow',d.policyId,d.version),v=p.value;need(d.asOf>=v.validFrom&&(v.validTo===null||d.asOf<v.validTo),'CONFIGURATION_REQUIRED');need(typeof ports.customerContext==='function','DATA_UNAVAILABLE');
  const context=await ports.customerContext(ctx,{partyId:d.partyId,productId:v.productId,asOf:d.asOf});need(context&&context.customer?.customerId===d.partyId&&context.customer?.productId===v.productId,'DATA_UNAVAILABLE');
  const rules=v.rules.map(r=>({tenantId:ctx.tenantId,version:p.version,productId:v.productId,status:'published',validFrom:v.validFrom,validTo:v.validTo,...r}));
  const plan=planCustomer({tenantId:ctx.tenantId,customer:context.customer,policies:context.policies,rules,asOf:d.asOf,maxSourceAgeDays:v.maxSourceAgeDays});
  const mutations=reconcileJobs({tenantId:ctx.tenantId,customerId:d.partyId,productId:v.productId,existing:context.existing??[],plan});
  s.workflowRuns.push({id:d.id,partyId:d.partyId,policyId:p.id,version:p.version,asOf:d.asOf,status:'SIMULATED',plan,mutations});result={status:'SIMULATED',id:d.id,plan,mutations};break;}
 }
 s.journal.push({requestId:command.requestId,actorId:ctx.actorId,action:a,fingerprint:sig,at:ctx.now,result});
 return {state:s,result,changed:true};
}
