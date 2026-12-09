import test from 'node:test';import assert from 'node:assert/strict';import {eventReservation} from '../src/event-reservation.mjs';
const eq=assert.equal;const x={"venue":{"id":"v","organizationId":"o","siteId":"s","status":"active","capacity":50},"actor":{"id":"a","organizationId":"o","siteId":"s","role":"manager"},"request":{"id":"r","customerRef":"c","venueId":"v","attendees":20,"start":100,"end":200},"existing":[],"online":false};
test("offline stays provisional",()=>(x=>eq(eventReservation(x).status,'offline_pending'))(x));
test("capacity rejected",()=>(x=>eq(eventReservation({...x,request:{...x.request,attendees:51}}).status,'rejected'))(x));
test("overlap blocked",()=>(x=>eq(eventReservation({...x,existing:[{id:'b',organizationId:'o',siteId:'s',venueId:'v',start:150,end:250,status:'confirmed'}]}).reason,'CONFLICT'))(x));
