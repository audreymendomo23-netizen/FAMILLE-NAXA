import test from 'node:test';import assert from 'node:assert/strict';import {livechatEvent} from '../../src/operations/duo-livechat-event.mjs';
const eq=assert.equal;const x={"thread":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"t","requesterId":"u","assignedAgentId":"a","version":1,"state":"active"},"actor":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"u","role":"requester"},"event":{"id":"e","expectedVersion":1,"action":"send","contentRef":"m","attachments":[]},"grant":{"threadId":"t","actorId":"u","siteId":"s","verified":true,"expiresAt":200},"now":100};
test("message candidate",()=>(x=>eq(livechatEvent(x).delivered,false))(x));
test("foreign thread grant blocked",()=>(x=>eq(livechatEvent({...x,grant:{...x.grant,threadId:'other'}}).reason,'THREAD_SCOPE'))(x));
test("attachment policy required",()=>(x=>eq(livechatEvent({...x,event:{...x.event,attachments:[{ref:'file'}]}}).reason,'ATTACHMENT_POLICY_REQUIRED'))(x));
