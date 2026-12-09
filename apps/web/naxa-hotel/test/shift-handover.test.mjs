import test from 'node:test';import assert from 'node:assert/strict';import {shiftHandover} from '../src/shift-handover.mjs';
const eq=assert.equal;const x={"shift":{"organizationId":"o","siteId":"s","id":"s","outgoingId":"a","incomingId":"b","state":"open","version":1},"actor":{"organizationId":"o","siteId":"s","id":"a"},"recipient":{"organizationId":"o","siteId":"s","id":"b","accepted":true},"count":5000,"expected":5000,"keys":["k"],"notes":"n"};
test("balanced handover",()=>(x=>eq(shiftHandover(x).differenceXaf,0))(x));
test("unapproved cash gap",()=>(x=>eq(shiftHandover({...x,count:4000}).reason,'CASH_DIFFERENCE'))(x));
test("recipient acceptance required",()=>(x=>eq(shiftHandover({...x,recipient:{...x.recipient,accepted:false}}).status,'review_required'))(x));
