import test from 'node:test';import assert from 'node:assert/strict';import {schoolMessage} from '../src/school-message.mjs';
const eq=assert.equal;const x={"thread":{"id":"t","schoolId":"s","studentId":"c","parentId":"p","staffId":"a","status":"active"},"actor":{"id":"p","role":"parent"},"message":{"id":"m","threadId":"t","contentRef":"ref"},"grant":{"threadId":"t","schoolId":"s","studentId":"c","actorId":"p","active":true,"authorizationVerified":true}};
test("authorized thread",()=>(x=>eq(schoolMessage(x).recipientId,'a'))(x));
test("minor direct message denied",()=>(x=>eq(schoolMessage({...x,actor:{id:'c',role:'student'}}).status,'rejected'))(x));
test("other parent denied",()=>(x=>eq(schoolMessage({...x,actor:{id:'q',role:'parent'}}).status,'rejected'))(x));
