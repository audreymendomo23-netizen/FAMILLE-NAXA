import test from 'node:test';import assert from 'node:assert/strict';import {preventiveMaintenance} from '../../src/operations/duo-preventive-maintenance.mjs';
const eq=assert.equal;const x={"asset":{"organizationId":"o","siteId":"s","appId":"naxa-hotel","id":"a","status":"active"},"plan":{"organizationId":"o","siteId":"s","appId":"naxa-hotel","id":"p","assetId":"a","status":"approved","nextDueAt":100,"intervalMs":20},"actor":{"organizationId":"o","siteId":"s","appId":"naxa-hotel","id":"m","role":"manager"},"now":110,"priorRefs":[]};
test("due occurrence",()=>(x=>eq(preventiveMaintenance(x).nextDueAt,120))(x));
test("future plan not due",()=>(x=>eq(preventiveMaintenance({...x,now:90}).status,'not_due'))(x));
test("duplicate occurrence blocked",()=>(x=>eq(preventiveMaintenance({...x,priorRefs:['p:100']}).reason,'ALREADY_CREATED'))(x));
