import test from 'node:test';import assert from 'node:assert/strict';import {stockCount} from '../../src/inventory/duo-stock-count.mjs';
const eq=assert.equal;const x={"item":{"organizationId":"o","siteId":"s","appId":"campus237","id":"i","unit":"piece","version":1,"quantityMilli":2000},"session":{"organizationId":"o","siteId":"s","appId":"campus237","id":"s","status":"open"},"actor":{"organizationId":"o","siteId":"s","appId":"campus237","id":"u","role":"stock_manager"},"event":{"id":"e","itemId":"i","expectedVersion":1,"countedMilli":2000}};
test("balanced inventory",()=>(x=>eq(stockCount(x).deltaMilli,0))(x));
test("difference needs approval",()=>(x=>eq(stockCount({...x,event:{...x.event,countedMilli:1000}}).reason,'DISCREPANCY_APPROVAL_REQUIRED'))(x));
test("fractional piece denied",()=>(x=>eq(stockCount({...x,event:{...x.event,countedMilli:1500}}).reason,'INDIVISIBLE_UNIT'))(x));
