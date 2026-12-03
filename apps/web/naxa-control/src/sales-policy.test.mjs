import test from 'node:test';
import assert from 'node:assert/strict';
import {SALES_POLICY,salesTarget,variableTarget,evaluateConfirmedSales} from './sales-policy.mjs';
const target=Object.fromEntries(SALES_POLICY.solutions.map(s=>[s.name,s.target]));
test('approved seven-product policy, staff structure and prospecting',()=>{
 assert.equal(SALES_POLICY.solutions.length,7);assert.equal(salesTarget,155);assert.equal(variableTarget,150000);
 assert.equal(SALES_POLICY.dailyQualifiedProspects,20);assert.equal(SALES_POLICY.visitsRequiredMonth1,false);
 assert.equal(SALES_POLICY.salesStaff,SALES_POLICY.regionalManagers*SALES_POLICY.supervisionTarget);
});
test('a surplus cannot compensate for an abandoned product',()=>{
 const counts={...target,'BOOTIK':50,'LOYABLE':0};const result=evaluateConfirmedSales(counts);
 assert.equal(result.total,155);assert.equal(result.allProductTargetsMet,false);
 assert.equal(evaluateConfirmedSales(target).allProductTargetsMet,true);
});
test('30 percent threshold is per product and exact for integer sales',()=>{
 const r=evaluateConfirmedSales({...target,'BOOTIK':7,'ZIPPLE':8,'NAXA+':1});
 assert.equal(r.rows.find(x=>x.name==='BOOTIK').variableThresholdMet,false);
 assert.equal(r.rows.find(x=>x.name==='ZIPPLE').variableThresholdMet,true);
 assert.equal(r.rows.find(x=>x.name==='NAXA+').variableThresholdMet,false);
 assert.equal(evaluateConfirmedSales({...target,'NAXA+':2}).rows.find(x=>x.name==='NAXA+').variableThresholdMet,true);
});
test('missing, invalid, or unrelated counts fail closed rather than imply zero',()=>{
 for(const v of [null,{}, {...target,'BOOTIK':-1},{...target,'BOOTIK':1.5},{...target,'BOOTIK':'25'},{...target,OTHER:2}])assert.equal(evaluateConfirmedSales(v),null);
});
