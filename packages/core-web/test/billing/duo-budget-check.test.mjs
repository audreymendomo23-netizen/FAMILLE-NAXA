import test from 'node:test';import assert from 'node:assert/strict';import {budgetCheck} from '../../src/billing/duo-budget-check.mjs';
const eq=assert.equal;const x={"budget":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"b","departmentId":"d","periodId":"p","status":"approved","version":1,"limitXaf":5000},"request":{"id":"r","budgetId":"b","expectedVersion":1,"amountXaf":1000},"actor":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"u","role":"manager"},"commitments":[]};
test("remaining budget",()=>(x=>eq(budgetCheck(x).remainingXaf,4000))(x));
test("overrun blocked",()=>(x=>eq(budgetCheck({...x,request:{...x.request,amountXaf:6000}}).reason,'BUDGET_EXCEEDED'))(x));
test("stale version denied",()=>(x=>eq(budgetCheck({...x,request:{...x.request,expectedVersion:2}}).reason,'INVALID_BUDGET'))(x));
