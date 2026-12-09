import test from 'node:test';import assert from 'node:assert/strict';import {operatorFee} from '../../src/billing/duo-operator-fee.mjs';
const eq=assert.equal;const x={"payment":{"appId":"naxa-hotel","organizationId":"o","id":"p","operator":"synthetic","channel":"merchant","currency":"XAF","amountXaf":10000},"policy":{"appId":"naxa-hotel","organizationId":"o","status":"approved","version":"v","sourceRef":"test","from":0,"until":200,"payer":"customer","rounding":"half_up","bands":[{"operator":"synthetic","channel":"merchant","minXaf":1,"maxXaf":20000,"fixedXaf":50,"rateBps":100,"feeCapXaf":200}]},"now":100};
test("synthetic fee",()=>(x=>eq(operatorFee(x).customerDueXaf,10150))(x));
test("no policy no quote",()=>(x=>eq(operatorFee({...x,policy:null}).reason,'APPROVED_OPERATOR_POLICY_REQUIRED'))(x));
test("overlapping bands denied",()=>(x=>eq(operatorFee({...x,policy:{...x.policy,bands:[...x.policy.bands,...x.policy.bands]}}).reason,'OVERLAPPING_BANDS'))(x));
