import test from 'node:test';import assert from 'node:assert/strict';import {reconcileChannel} from '../src/channel-reconciliation.mjs';
const eq=assert.equal;const x={"channel":{"id":"ch","organizationId":"o","siteId":"s","roomId":"r","active":true},"feed":{"channelId":"ch","verifiedSource":true,"fetchedAt":90,"events":[{"uid":"u","sequence":1,"arrival":"2027-01-01","departure":"2027-01-03","status":"active"}]},"prior":[],"now":100};
test("normalized block candidate",()=>(x=>eq(reconcileChannel(x).changes[0].operation,'review_block'))(x));
test("missing entry does not cancel",()=>(x=>{const z=reconcileChannel({...x,feed:{...x.feed,events:[]},prior:[{...x.feed.events[0],channelId:'ch',roomId:'r'}]});eq(z.autoCancelMissing,false);eq(z.missingPriorUids.length,1)})(x));
test("same sequence contradictory data rejected",()=>(x=>eq(reconcileChannel({...x,prior:[{...x.feed.events[0],departure:'2027-01-04',channelId:'ch',roomId:'r'}]}).reason,'SEQUENCE_CONFLICT'))(x));
test("invalid calendar date rejected",()=>(x=>eq(reconcileChannel({...x,feed:{...x.feed,events:[{...x.feed.events[0],arrival:'2027-02-30'}]}}).reason,'INVALID_EVENT'))(x));
