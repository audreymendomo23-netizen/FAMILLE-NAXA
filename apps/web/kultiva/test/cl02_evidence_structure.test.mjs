import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {offlineEnduranceStructure,individualQualificationStructure} from '../../../kultiva/backend-candidate/qualification-evidence.mjs';
const sha='a'.repeat(40),hash='b'.repeat(64);
const at=h=>new Date(Date.UTC(2026,11,1)+h*3600000).toISOString();
const report=()=>({sha,platform:'android',targetId:'fixture',realElapsed:true,startedAt:at(0),endedAt:at(72),checkpoints:[0,24,48,72].map(h=>({at:at(h),networkDisabled:true,activeNetwork:false,logSha256:hash})),operations:Array.from({length:100},(_,i)=>({id:'op'+i,at:at(i/2),persisted:true})),restarts:[1,24,48,71].map(h=>({at:at(h),restored:true,logSha256:hash})),replayWithoutDuplicates:true,conflictRejected:true,lossCount:0,restoreVerified:true,artifactSha256:hash,reviewer:'fixture',independentReview:true});
test('G2 offline structure rejects short duration, online checkpoint, lost and duplicate operations',()=>{
 const r=report();assert.equal(offlineEnduranceStructure(sha,r).status,'evidence_review_required');assert.equal(offlineEnduranceStructure(sha,r).qualificationGranted,false);
 for(const bad of [{...r,endedAt:at(71)},{...r,realElapsed:false},{...r,checkpoints:r.checkpoints.map((x,i)=>i===1?{...x,activeNetwork:true}:x)},{...r,operations:r.operations.slice(1)},{...r,operations:[...r.operations,r.operations[0]]},{...r,lossCount:1},{...r,restarts:[]},{...r,sha:'c'.repeat(40)}])assert.equal(offlineEnduranceStructure(sha,bad).status,'blocked');
});
test('CL02 individual evidence inventory is fail closed for all 76 requirements; aggregate success cannot qualify a gate',()=>{
 const matrix=JSON.parse(readFileSync(new URL('../../../../docs/apps/kultiva/MATRICE_QUALIFICATION_CL02.json',import.meta.url),'utf8'));
 const result=individualQualificationStructure({sha,matrix});assert.equal(result.rows.length,76);assert.equal(result.qualified,0);assert.ok(result.rows.every(x=>x.status==='open'));
 const id=matrix.requirements[0].id;const evidence=[{id,gate:'G1',sha,verdict:'pass',artifactSha256:hash,reference:'fixture',reviewer:'fixture',independentReview:true,platform:'web',scenario:'nominal',allContractSubcriteriaReviewed:true}];
 const partial=individualQualificationStructure({sha,matrix,evidence});assert.ok(!partial.rows[0].missing.includes('G1:web:nominal'));assert.ok(partial.rows[0].missing.includes('G1:android:nominal'));assert.equal(partial.qualified,0);
 assert.ok(individualQualificationStructure({sha,matrix,evidence:[...evidence,...evidence]}).rows[0].missing.includes('G1:web:nominal'));
 assert.throws(()=>individualQualificationStructure({sha,matrix:{requirements:matrix.requirements.slice(1)}}));
});
