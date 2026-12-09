import test from 'node:test';import assert from 'node:assert/strict';import {keyCustody} from '../src/key-custody.mjs';
const eq=assert.equal;const x={"key":{"id":"k","organizationId":"o","siteId":"s","roomId":"r","version":1,"state":"available"},"stay":{"id":"st","organizationId":"o","siteId":"s","roomId":"r","status":"open"},"actor":{"id":"a","organizationId":"o","siteId":"s","role":"reception"},"event":{"id":"e","expectedVersion":1,"at":100,"action":"issue","recipientVerified":true},"seenIds":[]};
test("verified issue",()=>(x=>eq(keyCustody(x).to,'issued'))(x));
test("wrong room blocked",()=>(x=>eq(keyCustody({...x,stay:{...x.stay,roomId:'other'}}).status,'rejected'))(x));
test("missing return proof blocked",()=>(x=>eq(keyCustody({...x,key:{...x.key,state:'issued',stayId:'st'},event:{...x.event,action:'return'}}).status,'rejected'))(x));
test("lost key cannot be issued",()=>(x=>eq(keyCustody({...x,key:{...x.key,state:'lost'}}).status,'rejected'))(x));
