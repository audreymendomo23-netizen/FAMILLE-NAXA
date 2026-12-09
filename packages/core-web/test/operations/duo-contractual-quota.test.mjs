import test from 'node:test';import assert from 'node:assert/strict';import {contractualQuota} from '../../src/operations/duo-contractual-quota.mjs';
const eq=assert.equal;const x={"contract":{"appId":"naxa-hotel","organizationId":"o","id":"c","status":"approved","version":"v","costEvidenceRef":"cost","from":0,"until":200,"limits":{"devices":10}},"usage":{"appId":"naxa-hotel","organizationId":"o","contractId":"c","metric":"devices","status":"verified","count":8,"version":1},"request":{"metric":"devices","delta":1},"now":100};
test("contract capacity",()=>(x=>eq(contractualQuota(x).remaining,1))(x));
test("capacity excess review",()=>(x=>eq(contractualQuota({...x,request:{...x.request,delta:3}}).reason,'CAPACITY_REVIEW_REQUIRED'))(x));
test("missing actual limit",()=>(x=>eq(contractualQuota({...x,contract:{...x.contract,limits:{}}}).reason,'CONTRACTUAL_LIMIT_REQUIRED'))(x));
