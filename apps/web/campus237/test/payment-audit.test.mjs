import test from 'node:test';import assert from 'node:assert/strict';import {paymentAudit} from '../src/payment-audit.mjs';
const eq=assert.equal;const x={"claim":{"schoolId":"s","id":"c","studentId":"st","yearId":"y","feeId":"f","beneficiaryRef":"b","transactionRef":"t","amountXaf":5000},"source":{"schoolId":"s","studentId":"st","yearId":"y","feeId":"f","beneficiaryRef":"b","transactionRef":"t","amountXaf":5000,"verified":true,"kind":"official_statement","status":"settled","evidenceRef":"ev"},"actor":{"schoolId":"s","id":"a","role":"accountant"},"priorRefs":[]};
test("official settlement eligible",()=>(x=>eq(paymentAudit(x).status,'ready_for_atomic_server_reconciliation'))(x));
test("photo not confirmed",()=>(x=>eq(paymentAudit({...x,source:{...x.source,kind:'photo'}}).reason,'UNCONFIRMED_EVIDENCE'))(x));
test("replay denied",()=>(x=>eq(paymentAudit({...x,priorRefs:['t']}).reason,'SCOPE_OR_DUPLICATE'))(x));
