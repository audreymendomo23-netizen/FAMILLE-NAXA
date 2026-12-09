import {readFile,access} from "node:fs/promises";import assert from "node:assert/strict";
const read=async p=>JSON.parse(await readFile(p,"utf8"));const r=await read("docs/naxa-services/NAXA_SERVICES_EXECUTION_REGISTRY.json"),m=await read("docs/naxa-services/NAXA_SERVICES_GLOBAL_QUALIFICATION_2026-11-27.json");
assert.equal(r.branch,"work/naxa-services-completion-20261120");assert.match(r.reviewedCommit,/^[0-9a-f]{40}$/);assert.equal(r.coverageComplete,false);assert.equal(r.constructionPercentage,null);assert.equal(m.items.length,43);assert.equal(new Set(m.items.map(x=>x.id)).size,43);const ids=new Set(m.items.map(x=>x.id)),linked=new Set(),domains=new Set();
for(const d of r.domains){assert.ok(!domains.has(d.id)&&d.title&&d.criteria.length);domains.add(d.id);assert.ok(["scoped","partial","incomplete"].includes(d.construction));if(d.construction!=="incomplete")assert.ok(d.anchors.length);for(const id of d.criteria){assert.ok(ids.has(id),id);linked.add(id);}for(const p of d.anchors)await access(p);}for(const p of r.referenceDocuments)await access(p);assert.deepEqual([...linked].sort(),[...ids].sort());
// A residual note usually means partial construction. B4-03 is a documented
// exception: its note specifies mandatory evidence to replay, not missing scope.
// The exception never promotes a result; qualify-one still requires all exact-SHA markers.
function auditResidual(x){
 assert.ok(["replay","partial","development","external"].includes(x.status),x.id);
 if(!x.residual)return;
 assert.equal(typeof x.residual,"string",x.id);
 assert.ok(x.residual.trim().length>0,x.id);
 if(x.status==="partial")return;
 assert.equal(x.id,"B4-03","Unreviewed residual classification: "+x.id);
 assert.equal(x.status,"replay",x.id);
 const s=x.scopeReview;
 assert.ok(s&&typeof s.review==="string"&&s.review.trim().length>0,"Missing scoped review");
 assert.match(s.reviewedCommit,/^[0-9a-f]{40}$/);
 for(const key of ["sqlJob","replayJob","androidJob"])assert.ok(Number.isSafeInteger(s[key])&&s[key]>0,"Missing "+key);
}
for(const x of m.items)auditResidual(x);
// Regression: reject unauthorized promotions and incomplete review metadata.
const reviewed=m.items.find(x=>x.id==="B4-03");
assert.ok(reviewed&&reviewed.residual&&reviewed.scopeReview);
assert.doesNotThrow(()=>auditResidual(reviewed));
assert.throws(()=>auditResidual({...reviewed,id:"B4-04"}));
assert.throws(()=>auditResidual({...reviewed,scopeReview:undefined}));
assert.throws(()=>auditResidual({...reviewed,scopeReview:{...reviewed.scopeReview,androidJob:0}}));
assert.throws(()=>auditResidual({...reviewed,status:"external"}));
assert.doesNotThrow(()=>auditResidual({...reviewed,id:"B4-04",status:"partial"}));
console.log("PASS execution registry: "+domains.size+" known domains, all "+linked.size+" residual criteria linked; no invented global percentage");
