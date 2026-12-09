import test from 'node:test';import assert from 'node:assert/strict';import {supplierSettlement} from '../../src/billing/duo-supplier-settlement.mjs';
const eq=assert.equal;const x={"debt":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"d","supplierId":"s1","invoiceRef":"inv","status":"approved","version":1,"outstandingXaf":5000},"payment":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"p","debtId":"d","supplierId":"s1","status":"confirmed","currency":"XAF","amountXaf":1000},"actor":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"u","role":"finance_manager"},"priorRefs":[]};
test("partial settlement",()=>(x=>eq(supplierSettlement(x).remainingXaf,4000))(x));
test("duplicate denied",()=>(x=>eq(supplierSettlement({...x,priorRefs:['p']}).status,'review_required'))(x));
test("unconfirmed payment denied",()=>(x=>eq(supplierSettlement({...x,payment:{...x.payment,status:'pending'}}).status,'review_required'))(x));
