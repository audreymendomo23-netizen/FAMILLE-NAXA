import test from 'node:test';import assert from 'node:assert/strict';import {rateSuggestion} from '../src/dynamic-rate.mjs';
const eq=assert.equal;const x={"roomType":{"organizationId":"o","siteId":"s","id":"r"},"forecast":{"organizationId":"o","siteId":"s","roomTypeId":"r","date":"2026-12-10","status":"verified","asOf":90,"sellable":10,"confirmed":8},"baseline":{"organizationId":"o","siteId":"s","roomTypeId":"r","date":"2026-12-10","amountXaf":10000},"policy":{"organizationId":"o","siteId":"s","status":"approved","version":"v","maxAgeMs":20,"minXaf":8000,"maxXaf":11000,"bands":[{"fromBps":0,"toBps":10001,"adjustBps":2000}]},"actor":{"organizationId":"o","siteId":"s","id":"m","role":"manager"},"now":100};
test("configured cap",()=>(x=>eq(rateSuggestion(x).suggestedXaf,11000))(x));
test("stale forecast",()=>(x=>eq(rateSuggestion({...x,now:200}).reason,'POLICY_OR_FRESHNESS'))(x));
test("no auto publish",()=>(x=>eq(rateSuggestion(x).pricePublished,false))(x));
