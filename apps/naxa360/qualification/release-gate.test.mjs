import assert from 'node:assert/strict';
import {evaluateRelease,requiredGates} from './release-gate.mjs';
const sha='a'.repeat(40),ci={sha,status:'completed',conclusion:'success',jobs:[{conclusion:'success'}]};
const requirements=requiredGates.map(bulk=>({bulk,sha,status:'VERIFIED',evidence:['synthetic-test-proof']}));
const run=(o={})=>evaluateRelease({sha,ci,requirements,productionAuthorized:true,...o});
let n=0;function check(label,f){f();n++;console.log('PASS',label)}
check('verified evidence still human review',()=>assert.deepEqual(run(),{decision:'ELIGIBLE_FOR_HUMAN_REVIEW',blockers:[],requiresHumanDecision:true}));
check('no production authority no go',()=>assert.ok(run({productionAuthorized:false}).blockers.includes('PRODUCTION_NOT_AUTHORIZED')));
check('old revision CI denied',()=>assert.ok(run({ci:{...ci,sha:'b'.repeat(40)}}).blockers.includes('CI_EXACT_SHA_NOT_GREEN')));
check('failed job denied',()=>assert.equal(run({ci:{...ci,jobs:[{conclusion:'failure'}]}}).decision,'NO_GO'));
check('missing bulk denied',()=>assert.ok(run({requirements:requirements.slice(1)}).blockers.includes('B0_NOT_VERIFIED')));
check('partial bulk denied',()=>assert.ok(run({requirements:requirements.map(r=>r.bulk==='B9'?{...r,status:'PARTIAL'}:r)}).blockers.includes('B9_NOT_VERIFIED')));
check('no evidence denied',()=>assert.ok(run({requirements:requirements.map(r=>r.bulk==='B11'?{...r,evidence:[]}:r)}).blockers.includes('B11_NOT_VERIFIED')));
check('duplicate conflicting bulk denied',()=>assert.ok(run({requirements:[...requirements,requirements[0]]}).blockers.includes('B0_NOT_VERIFIED')));
console.log('NAXA360_RELEASE_GATE_PASS '+n);
