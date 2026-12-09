import test from 'node:test';import assert from 'node:assert/strict';import {guestFeedback} from '../src/guest-feedback.mjs';
const eq=assert.equal;const x={"stay":{"organizationId":"o","siteId":"s","id":"st","customerId":"c","status":"closed"},"actor":{"organizationId":"o","siteId":"s","id":"u","role":"manager"},"feedback":{"id":"f","stayId":"st","kind":"review","rating":4,"contentRef":"r"},"now":10};
test("review private",()=>(x=>eq(guestFeedback(x).publicAutomatically,false))(x));
test("preference requires consent",()=>(x=>eq(guestFeedback({...x,feedback:{...x.feedback,kind:'preference'}}).reason,'CONSENT_REQUIRED'))(x));
test("bad rating",()=>(x=>eq(guestFeedback({...x,feedback:{...x.feedback,rating:6}}).reason,'INVALID_RATING'))(x));
