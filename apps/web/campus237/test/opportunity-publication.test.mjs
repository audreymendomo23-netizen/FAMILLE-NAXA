import test from 'node:test';import assert from 'node:assert/strict';import {opportunityPublication} from '../src/opportunity-publication.mjs';
const eq=assert.equal;
const op={"listing":{"id":"l","partnerId":"p","state":"moderated","humanApproved":true,"reviewRef":"r","formulaId":"std"},"partner":{"id":"p","status":"active","verified":true},"policy":{"status":"approved","formulaId":"std","version":"v1","validFrom":0,"validUntil":200,"durationDays":7,"priceXaf":1000,"sponsored":false},"payment":{"id":"tx","status":"confirmed","currency":"XAF","amount":1000,"listingId":"l","partnerId":"p","policyVersion":"v1","alreadyConsumed":false},"now":100};
test("approved seven day campaign prepared",()=>eq(opportunityPublication(op).expiresAt,100+7*86400000));
test("missing price policy blocks commercial publication",()=>eq(opportunityPublication({...op,policy:null}).reason,'COMMERCIAL_POLICY_REQUIRED'));
test("pending or consumed payment blocked",()=>{eq(opportunityPublication({...op,payment:{...op.payment,status:'pending'}}).reason,'PAYMENT_NOT_CONFIRMED');eq(opportunityPublication({...op,payment:{...op.payment,alreadyConsumed:true}}).reason,'PAYMENT_NOT_CONFIRMED')});
test("sponsored placement cannot affect school ranking",()=>eq(opportunityPublication({...op,policy:{...op.policy,sponsored:true}}).schoolRankingEffect,false));
