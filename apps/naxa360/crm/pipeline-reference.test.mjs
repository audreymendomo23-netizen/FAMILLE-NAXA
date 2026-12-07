import assert from 'node:assert/strict';
import {transitionOpportunity} from './pipeline-reference.mjs';
const at='2026-12-07T08:00:00.000Z';
const opportunity={tenantId:'A',id:'opp1',productId:'P',stageId:'new',revision:1};
const policy={tenantId:'A',productId:'P',policyId:'pipe',version:1,status:'published',validFrom:'2026-01-01T00:00:00.000Z',validTo:null,stages:[{id:'new',terminal:false},{id:'qualified',terminal:false},{id:'won',terminal:true}],transitions:[{from:'new',to:'qualified',requiresReason:false},{from:'qualified',to:'won',requiresReason:true}]};
const request={requestId:'req1',toStageId:'qualified',expectedRevision:1,reason:null};
const run=(o={})=>transitionOpportunity({tenantId:'A',opportunity,policy,actorId:'alice',allowedOpportunityIds:['opp1'],request,asOf:at,...o});
let n=0;function check(label,f){f();n++;console.log('PASS',label)}
check('configured transition planned',()=>{const r=run();assert.equal(r.next.stageId,'qualified');assert.equal(r.next.revision,2);assert.equal(r.event.policyVersion,1)});
check('skipping configured stages denied',()=>assert.equal(run({request:{...request,toStageId:'won'}}).status,'TRANSITION_NOT_ALLOWED'));
check('stale revision conflict',()=>assert.equal(run({request:{...request,expectedRevision:0}}).status,'CONFLICT'));
check('reason required by config',()=>assert.equal(run({opportunity:{...opportunity,stageId:'qualified'},request:{...request,toStageId:'won'}}).status,'REASON_REQUIRED'));
check('won is not payment or confirmed sale',()=>{const r=run({opportunity:{...opportunity,stageId:'qualified'},request:{...request,toStageId:'won',reason:'agreement'}});assert.equal(r.event.eventType,'opportunity.stage_changed');assert.equal(r.next.stageId,'won')});
check('cross tenant rejected',()=>assert.throws(()=>run({opportunity:{...opportunity,tenantId:'B'}}),/INVALID_CONTEXT/));
check('out of assignment forbidden',()=>assert.equal(run({allowedOpportunityIds:[]}).status,'FORBIDDEN'));
check('missing policy explicit',()=>assert.equal(run({policy:null}).status,'CONFIGURATION_REQUIRED'));
check('draft rejected',()=>assert.throws(()=>run({policy:{...policy,status:'draft'}}),/INVALID_PIPELINE_POLICY/));
check('duplicate transition rejected',()=>assert.throws(()=>run({policy:{...policy,transitions:[...policy.transitions,policy.transitions[0]]}}),/INVALID_PIPELINE_TRANSITION/));
console.log('NAXA360_PIPELINE_PASS '+n);
