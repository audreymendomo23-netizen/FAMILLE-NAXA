import test from 'node:test';import assert from 'node:assert/strict';import {loyaltyCredit} from '../src/loyalty-credit.mjs';
const eq=assert.equal;
const lo={"account":{"id":"a","organizationId":"o","customerId":"c","status":"active","points":5,"version":1},"stay":{"id":"s","siteId":"h","organizationId":"o","customerId":"c","status":"closed","settlementStatus":"confirmed","eligibleSpendXaf":15000},"policy":{"organizationId":"o","status":"approved","version":"v","validFrom":0,"validUntil":200,"xafPerPoint":1000,"maxPointsPerStay":10},"actor":{"id":"m","organizationId":"o","siteIds":["h"],"role":"manager"},"priorStayRefs":[],"now":100};
test("points are capped by approved policy",()=>{const x=loyaltyCredit(lo);eq(x.points,10);eq(x.balanceAfter,15)});
test("duplicate stay cannot earn twice",()=>eq(loyaltyCredit({...lo,priorStayRefs:['s']}).reason,'INVALID_SCOPE_OR_STAY'));
test("unpaid or open stay denied",()=>eq(loyaltyCredit({...lo,stay:{...lo.stay,settlementStatus:'pending'}}).reason,'INVALID_SCOPE_OR_STAY'));
test("unapproved policy and unauthorized site rejected",()=>{eq(loyaltyCredit({...lo,policy:{...lo.policy,status:'draft'}}).reason,'POLICY_REQUIRED');eq(loyaltyCredit({...lo,actor:{...lo.actor,siteIds:['other']}}).reason,'INVALID_SCOPE_OR_STAY')});
