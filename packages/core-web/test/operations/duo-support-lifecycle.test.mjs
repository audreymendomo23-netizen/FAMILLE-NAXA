import test from 'node:test';import assert from 'node:assert/strict';import {supportLifecycle} from '../../src/operations/duo-support-lifecycle.mjs';
const eq=assert.equal;const x={"ticket":{"id":"t","appId":"naxa-hotel","organizationId":"o","requesterId":"u","createKey":"c","forwardKey":"f","version":1,"state":"draft"},"actor":{"id":"u","appId":"naxa-hotel","organizationId":"o"},"event":{"id":"e","expectedVersion":1,"action":"forward"}};
test("central request not falsely forwarded",()=>(x=>eq(supportLifecycle(x).forwarded,false))(x));
test("other requester denied",()=>(x=>eq(supportLifecycle({...x,actor:{...x.actor,id:'other'}}).reason,'TRANSITION_DENIED'))(x));
test("unverified central receipt denied",()=>(x=>eq(supportLifecycle({...x,event:{...x.event,action:'sync'},actor:{...x.actor,role:'support_sync'}}).reason,'CENTRAL_RECEIPT_REQUIRED'))(x));
