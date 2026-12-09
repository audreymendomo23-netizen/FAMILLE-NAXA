import test from 'node:test';import assert from 'node:assert/strict';import {bookingRequest} from '../src/booking-request.mjs';
const eq=assert.equal;const x={"hotel":{"organizationId":"o","siteId":"s","publicBookingEnabled":true},"offer":{"organizationId":"o","siteId":"s","id":"of","status":"published","capacity":2,"validUntil":200},"request":{"id":"r","offerId":"of","arrival":"2027-01-01","departure":"2027-01-02","guests":2,"contactRef":"ct","contactConsent":true},"now":100,"priorIds":[]};
test("request not reservation",()=>(x=>eq(bookingRequest(x).reservationConfirmed,false))(x));
test("excess guests denied",()=>(x=>eq(bookingRequest({...x,request:{...x.request,guests:3}}).status,'rejected'))(x));
test("no contact consent denied",()=>(x=>eq(bookingRequest({...x,request:{...x.request,contactConsent:false}}).status,'rejected'))(x));
