import assert from 'node:assert/strict';
import {readProductReview} from './product-review-reference.mjs';
const at='2026-12-06T00:00:00.000Z',base={profile:'director',rootId:'root',products:['P','Q']};
const row=(kind,id,parentId,actual,target)=>({kind,id,parentId,actual,target,coverageId:'coverage'});
const read=async({productId})=>({status:'OK',rootId:'root',asOf:at,knownAt:at,periodStart:'2026-11-01T00:00:00.000Z',periodEnd:'2026-12-01T00:00:00.000Z',metric:productId==='P'?'net_count':'net_minor',currency:'XAF',consistency:'REPEATABLE_READ',rows:[row('unit','root',null,'20','30'),row('unit','team','root','10','15'),row('personal','alice','root','5','10'),row('personal','bob','team','10','15')]});
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
await check('different metrics never compared or summed',async()=>{const r=await readProductReview({configuration:base,asOf:at,actorId:'alice',read});assert.equal(r.comparable,false);assert.equal(r.rows.length,2);assert.equal(r.rows[0].actual,'20');assert.equal(r.rows[0].personal.actual,'5')});
await check('commercial sees only own result',async()=>{const r=await readProductReview({configuration:{...base,profile:'commercial'},asOf:at,actorId:'alice',read});assert.equal(r.rows[0].actual,'5');assert.deepEqual(r.rows[0].children,[]);assert.equal(JSON.stringify(r).includes('bob'),false)});
await check('unauthorized product omitted and missing fact explicit',async()=>{const r=await readProductReview({configuration:base,asOf:at,actorId:'alice',read:async q=>({status:q.productId==='P'?'FORBIDDEN':'DATA_UNAVAILABLE'})});assert.equal(r.excludedCount,1);assert.deepEqual(r.rows,[{productId:'Q',status:'DATA_UNAVAILABLE'}]);assert.equal(r.status,'PARTIAL')});
await check('duplicate configured products refused',()=>assert.rejects(()=>readProductReview({configuration:{...base,products:['P','P']},asOf:at,actorId:'alice',read}),/INVALID_CONFIGURATION/));
await check('four profile views separate direct members, unit aggregates and individual performance',async()=>{
 const view=profile=>readProductReview({configuration:{...base,profile},asOf:at,actorId:'alice',read,specialized:true});
 const commercial=await view('commercial'),supervisor=await view('supervisor'),manager=await view('manager'),director=await view('director');
 assert.equal(commercial.rows[0].detail.progress.remaining,'5');assert.deepEqual(commercial.rows[0].detail.members,[]);assert.deepEqual(commercial.rows[0].detail.units,[]);
 assert.deepEqual(supervisor.rows[0].detail.members.map(x=>x.id),['alice']);assert.deepEqual(supervisor.rows[0].detail.units,[]);
 for(const r of [manager,director]){assert.deepEqual(r.rows[0].detail.units.map(x=>x.id),['team']);assert.deepEqual(r.rows[0].detail.members,[]);assert.equal(r.rows[0].detail.own.actual,'5');assert.equal(JSON.stringify(r).includes('bob'),false)}
 assert.equal(manager.rows[0].detail.kind,'UNITS');assert.equal(director.rows[0].detail.kind,'STRATEGIC_UNITS');assert.equal(director.comparable,false);
});
console.log('NAXA360_PRODUCT_REVIEW_PASS '+n);
