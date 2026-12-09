import test from 'node:test';import assert from 'node:assert/strict';import {corporateInvoice} from '../src/corporate-invoice.mjs';
const eq=assert.equal;const x={"account":{"organizationId":"o","siteId":"s","id":"a","companyRef":"co","status":"approved","creditLimitXaf":10000,"outstandingXaf":2000},"stays":[{"organizationId":"o","siteId":"s","id":"st","corporateAccountId":"a","status":"closed","billingAuthorized":true,"currency":"XAF","billableXaf":5000}],"actor":{"organizationId":"o","siteId":"s","id":"u","role":"accountant"},"invoice":{"id":"i","accountId":"a","periodId":"p"},"priorStayIds":[]};
test("invoice draft total",()=>(x=>eq(corporateInvoice(x).totalXaf,5000))(x));
test("credit limit",()=>(x=>eq(corporateInvoice({...x,account:{...x.account,creditLimitXaf:6000}}).reason,'CREDIT_LIMIT'))(x));
test("duplicate stay",()=>(x=>eq(corporateInvoice({...x,priorStayIds:['st']}).reason,'INVALID_STAY'))(x));
