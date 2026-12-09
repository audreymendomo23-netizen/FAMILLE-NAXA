import test from 'node:test';import assert from 'node:assert/strict';
const eq=assert.equal;
import {prepareNightClosure} from '../src/night-closure.mjs';
const nx={"session":{"organizationId":"o","siteId":"s","id":"night","businessDate":"2026-12-09","state":"open","version":1,"movementsComplete":true},"actor":{"organizationId":"o","siteId":"s","id":"u","role":"manager"},"opening":{"organizationId":"o","siteId":"s","sessionId":"night","businessDate":"2026-12-09","status":"confirmed","amountXaf":500},"movements":[{"organizationId":"o","siteId":"s","sessionId":"night","businessDate":"2026-12-09","id":"m","status":"confirmed","direction":"cash_in","currency":"XAF","amountXaf":1000,"evidenceRef":"receipt"}],"count":{"organizationId":"o","siteId":"s","sessionId":"night","businessDate":"2026-12-09","status":"verified","ref":"count","amountXaf":1500},"exceptions":[],"expectedVersion":1,"at":200};
test("cash derived from register",()=>eq(prepareNightClosure(nx).expectedCash,1500));
test("mismatch stops closing",()=>eq(prepareNightClosure({...nx,count:{...nx.count,amountXaf:1400}}).status,'review_required'));
test("pending movement stops closing",()=>eq(prepareNightClosure({...nx,movements:[{...nx.movements[0],status:'pending'}]}).reason,'MOVEMENT_REVIEW'));
test("duplicate movement stopped",()=>eq(prepareNightClosure({...nx,movements:[...nx.movements,...nx.movements]}).reason,'MOVEMENT_REVIEW'));
