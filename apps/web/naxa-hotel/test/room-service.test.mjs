import test from 'node:test';import assert from 'node:assert/strict';import {roomService} from '../src/room-service.mjs';
const eq=assert.equal;const x={"stay":{"organizationId":"o","siteId":"s","id":"st","roomId":"r","status":"open"},"order":{"organizationId":"o","siteId":"s","id":"o","stayId":"st","roomId":"r","kind":"room_service","state":"preparing","version":1,"priceVerified":true},"actor":{"organizationId":"o","siteId":"s","id":"a","role":"service_agent"},"event":{"id":"e","expectedVersion":1,"action":"deliver","deliveryRef":"d","deliveryVerified":true}};
test("delivery prepares charge only",()=>(x=>eq(roomService(x).chargeConfirmed,false))(x));
test("unverified delivery rejected",()=>(x=>eq(roomService({...x,event:{...x.event,deliveryVerified:false}}).reason,'DELIVERY_PROOF_REQUIRED'))(x));
test("zipple owns external order",()=>(x=>eq(roomService({...x,order:{...x.order,sourceApp:'zipple'}}).reason,'ZIPPLE_OWNS_ORDER'))(x));
