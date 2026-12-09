import test from 'node:test';import assert from 'node:assert/strict';import {customerHistory} from '../src/customer-history.mjs';
const eq=assert.equal;const x={"customer":{"id":"c","organizationId":"o"},"actor":{"id":"a","organizationId":"o","role":"manager","siteIds":["s"]},"stays":[{"id":"x","organizationId":"o","customerId":"c","siteId":"s","status":"closed","settlementStatus":"confirmed","closedAt":50,"settledXaf":5000}],"now":100};
test("authorized history",()=>(x=>eq(customerHistory(x).settledXaf,5000))(x));
test("foreign site omitted",()=>(x=>eq(customerHistory({...x,actor:{...x.actor,siteIds:[]}}).confirmedStays,0))(x));
test("foreign organization rejected",()=>(x=>eq(customerHistory({...x,stays:[{...x.stays[0],organizationId:'z'}]}).status,'denied'))(x));
