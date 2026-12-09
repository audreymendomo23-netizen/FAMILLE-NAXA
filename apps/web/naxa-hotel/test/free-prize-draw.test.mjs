import test from 'node:test';import assert from 'node:assert/strict';import {freePrizeDrawCore,prepareFreePrizeDraw} from '../server/free-prize-draw.mjs';
const eq=assert.equal;const x={"campaign":{"organizationId":"o","siteId":"s","id":"c","legalApprovalRef":"legal","policyVersion":"v","status":"approved","entryFeeXaf":0,"purchaseRequired":false,"from":0,"until":200,"version":1,"maxPrizeValueXaf":500,"remainingBudgetXaf":1000,"outcomes":[{"id":"a","weight":1,"valueXaf":100,"remaining":1},{"id":"b","weight":2,"valueXaf":500,"remaining":2}]},"entry":{"organizationId":"o","siteId":"s","id":"free","customerId":"c","campaignId":"c","freeEligibilityVerified":true,"purchaseRequired":false},"actor":{"organizationId":"o","siteId":"s","customerId":"c","eligibilityVerified":true},"request":{"id":"d","campaignId":"c","expectedVersion":1},"priorDraws":[],"now":100};
test("weighted outcome boundary",()=>(x=>{eq(freePrizeDrawCore(x,()=>0).outcomeId,'a');eq(freePrizeDrawCore(x,()=>1).outcomeId,'b')})(x));
test("paid draw denied",()=>(x=>eq(freePrizeDrawCore({...x,campaign:{...x.campaign,entryFeeXaf:100}},()=>0).status,'review_required'))(x));
test("repeat denied",()=>(x=>eq(freePrizeDrawCore({...x,priorDraws:[{id:'old',campaignId:'c',customerId:'c'}]},()=>0).reason,'DUPLICATE_OR_SCOPE'))(x));
test("exhausted stock blocks without changing odds",()=>(x=>eq(freePrizeDrawCore({...x,campaign:{...x.campaign,outcomes:[{...x.campaign.outcomes[0],remaining:0}]}},()=>0).reason,'OUTCOME_REVIEW'))(x));
test('real secure random source returns eligible outcome',()=>assert.ok(['a','b'].includes(prepareFreePrizeDraw(x).outcomeId)));

test('purchase requirement denied',()=>assert.equal(freePrizeDrawCore({...x,entry:{...x.entry,purchaseRequired:true}},()=>0).status,'review_required'));
