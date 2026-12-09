import test from 'node:test';import assert from 'node:assert/strict';import {apeContribution} from '../src/ape-contribution.mjs';
const eq=assert.equal;const x={"call":{"id":"c","schoolId":"s","apeId":"a","beneficiaryRef":"b","status":"authorized","statutoryApprovalVerified":true,"schoolApprovalVerified":true,"amountXaf":1000},"receipt":{"callId":"c","apeId":"a","beneficiaryRef":"b","amountXaf":1000,"currency":"XAF","status":"confirmed","transactionRef":"t"},"actor":{"id":"u"},"mandate":{"actorId":"u","schoolId":"s","apeId":"a","role":"ape_treasurer","active":true},"priorRefs":[]};
test("association ledger separated",()=>(x=>eq(apeContribution(x).ledger,'association_only'))(x));
test("duplicate payment blocked",()=>(x=>eq(apeContribution({...x,priorRefs:['t']}).status,'review_required'))(x));
test("wrong beneficiary blocked",()=>(x=>eq(apeContribution({...x,receipt:{...x.receipt,beneficiaryRef:'school'}}).status,'review_required'))(x));
