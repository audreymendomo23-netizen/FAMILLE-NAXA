import test from 'node:test';import assert from 'node:assert/strict';import {valuablesCustody} from '../src/valuables-custody.mjs';
const eq=assert.equal;const x={"record":{"organizationId":"o","siteId":"s","id":"r","stayId":"st","version":1,"state":"stored","sealRef":"seal"},"actor":{"organizationId":"o","siteId":"s","id":"u","role":"security"},"event":{"id":"e","expectedVersion":1,"action":"release","sealRef":"seal","receiptRef":"r","identityVerified":true,"at":10}};
test("sealed return",()=>(x=>eq(valuablesCustody(x).to,'released'))(x));
test("wrong seal",()=>(x=>eq(valuablesCustody({...x,event:{...x.event,sealRef:'other'}}).reason,'TRANSITION_DENIED'))(x));
test("identity required",()=>(x=>eq(valuablesCustody({...x,event:{...x.event,identityVerified:false}}).status,'rejected'))(x));
