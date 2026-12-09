import test from 'node:test';import assert from 'node:assert/strict';import {reservationException} from '../src/reservation-exception.mjs';
const eq=assert.equal;const x={"reservation":{"organizationId":"o","siteId":"s","id":"r","version":1,"state":"confirmed","arrivalAt":100},"actor":{"organizationId":"o","siteId":"s","id":"a","role":"reception"},"event":{"id":"e","expectedVersion":1,"action":"no_show","arrivalChecked":true},"policy":{"organizationId":"o","siteId":"s","status":"approved","version":"v","noShowGraceMs":10},"now":120};
test("no show after grace",()=>(x=>eq(reservationException(x).to,'no_show'))(x));
test("before grace denied",()=>(x=>eq(reservationException({...x,now:105}).status,'rejected'))(x));
test("no automatic penalty",()=>(x=>eq(reservationException(x).chargeAutomatically,false))(x));
