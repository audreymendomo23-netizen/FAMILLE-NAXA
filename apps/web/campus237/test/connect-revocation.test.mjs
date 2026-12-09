import test from 'node:test';import assert from 'node:assert/strict';import {connectRevocation} from '../src/connect-revocation.mjs';
const eq=assert.equal;const x={"connector":{"id":"c","schoolId":"s","providerId":"p"},"grant":{"id":"g","connectorId":"c","schoolId":"s","providerId":"p","status":"active","version":1},"actor":{"id":"a","schoolId":"s","role":"director","authorityVerified":true},"event":{"id":"e","expectedVersion":1,"reason":"school_withdrawal","evidenceRef":"ev"},"now":100};
test("revocation denies ingestion",()=>(x=>eq(connectRevocation(x).denyNewIngestion,true))(x));
test("foreign director denied",()=>(x=>eq(connectRevocation({...x,actor:{...x.actor,schoolId:'other'}}).status,'review_required'))(x));
test("stale version denied",()=>(x=>eq(connectRevocation({...x,event:{...x.event,expectedVersion:2}}).status,'review_required'))(x));
