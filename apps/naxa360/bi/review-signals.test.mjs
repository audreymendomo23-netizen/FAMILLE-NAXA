import assert from 'node:assert/strict';
import {recommendReview} from './review-signals.mjs';
const at='2026-12-07T08:00:00.000Z';
const configuration={tenantId:'A',policyId:'review',version:1,status:'published',validFrom:'2026-01-01T00:00:00.000Z',validTo:null,rules:[{key:'pace',threshold:80,direction:'below',maxAgeSeconds:3600,explanation:'Examiner le rythme commercial.'}]};
const facts=[{tenantId:'A',subjectId:'alice',key:'pace',status:'VERIFIED',value:60,asOf:at,factRef:'f1'}];
const run=(x={})=>recommendReview({tenantId:'A',subjectId:'alice',asOf:at,configuration,facts,authorized:true,...x});
let n=0;function check(label,f){f();n++;console.log('PASS',label)}
check('reuse explanatory review for below threshold',()=>{const r=run();assert.equal(r.status,'review');assert.equal(r.requiresHumanDecision,true);assert.equal(r.evidence[0].factRef,'f1')});
check('threshold configurable',()=>assert.equal(run({configuration:{...configuration,rules:[{...configuration.rules[0],threshold:50}]}}).status,'ok'));
check('above direction supported',()=>assert.equal(run({configuration:{...configuration,rules:[{...configuration.rules[0],direction:'above',threshold:50}]}}).status,'review'));
check('missing facts not OK',()=>assert.equal(run({facts:[]}).status,'DATA_UNAVAILABLE'));
check('unverified facts blocked',()=>assert.equal(run({facts:[{...facts[0],status:'DECLARED'}]}).status,'DATA_UNAVAILABLE'));
check('stale facts blocked',()=>assert.equal(run({facts:[{...facts[0],asOf:'2026-12-07T06:00:00.000Z'}]}).status,'DATA_UNAVAILABLE'));
check('cross tenant fact rejected',()=>assert.throws(()=>run({facts:[{...facts[0],tenantId:'B'}]}),/INVALID_SIGNAL_FACT/));
check('no permissions no evidence',()=>assert.deepEqual(run({authorized:false}),{status:'FORBIDDEN',requiresHumanDecision:true}));
check('configuration absent explicit',()=>assert.equal(run({configuration:null}).status,'CONFIGURATION_REQUIRED'));
check('draft not effective',()=>assert.throws(()=>run({configuration:{...configuration,status:'draft'}}),/INVALID_SIGNAL_CONFIG/));
console.log('NAXA360_REVIEW_SIGNALS_PASS '+n);
