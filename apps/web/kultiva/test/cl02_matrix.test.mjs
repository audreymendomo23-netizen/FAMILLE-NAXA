import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('CL02 qualification inventory covers all 76 distinct assigned requirements without fabricated green',()=>{
 const doc=JSON.parse(readFileSync(new URL('../../../../docs/apps/kultiva/MATRICE_QUALIFICATION_CL02.json',import.meta.url),'utf8'));
 const register=readFileSync(new URL('../../../../docs/apps/kultiva/REGISTRE_RESIDUEL_CL01.md',import.meta.url),'utf8');
 const expected=register.split('\n').filter(l=>l.includes('| CL02 |')).map(l=>l.split('|')[1].trim()).sort();
 assert.equal(expected.length,76);assert.equal(new Set(expected).size,76);assert.deepEqual(doc.requirements.map(x=>x.id).sort(),expected);
 assert.ok(doc.requirements.every(x=>Array.isArray(x.evidence)&&x.evidence.length>0),'Every requirement must have at least one identified evidence candidate, not necessarily a complete proof');
 assert.ok(doc.requirements.every(x=>x.closureReview?.criteriaToDemonstrate?.length>0&&x.closureReview?.contractSource&&x.closureReview?.missingProof?.length>0),'Each of the 76 requirements has a contract review and explicit remaining proof');
 for(const x of doc.requirements){assert.equal(Object.keys(x.gates).length,6);assert.ok(x.status!=='green'||Object.values(x.gates).every(g=>g==='proved'||g==='not_applicable_approved')&&x.evidence.some(e=>e.verified===true&&typeof e.sha==='string'&&/^[a-f0-9]{40}$/.test(e.sha)));}
});
