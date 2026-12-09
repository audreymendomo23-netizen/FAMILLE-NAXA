import test from 'node:test';import assert from 'node:assert/strict';import {lostProperty} from '../src/lost-property.mjs';
const eq=assert.equal;const x={"item":{"organizationId":"o","siteId":"s","id":"i","version":1,"state":"stored"},"actor":{"organizationId":"o","siteId":"s","id":"a","role":"security"},"event":{"id":"e","expectedVersion":1,"action":"release","at":100,"claimVerified":true,"receiptRef":"r"}};
test("verified claim returned",()=>(x=>eq(lostProperty(x).to,'returned'))(x));
test("unverified claim denied",()=>(x=>eq(lostProperty({...x,event:{...x.event,claimVerified:false}}).status,'rejected'))(x));
test("foreign site denied",()=>(x=>eq(lostProperty({...x,actor:{...x.actor,siteId:'x'}}).status,'rejected'))(x));
