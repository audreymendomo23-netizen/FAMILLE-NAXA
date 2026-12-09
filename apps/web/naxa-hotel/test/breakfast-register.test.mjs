import test from 'node:test';import assert from 'node:assert/strict';import {breakfastRegister} from '../src/breakfast-register.mjs';
const eq=assert.equal;const x={"organizationId":"o","siteId":"s","date":"2026-12-09","stays":[{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"st","roomId":"r","arrival":"2026-12-08","departure":"2026-12-09","status":"open","breakfastIncluded":true,"breakfastGuests":2}],"served":[{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"e","stayId":"st","date":"2026-12-09","status":"confirmed","quantity":1}],"actor":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","role":"service_agent"}};
test("departure morning entitlement",()=>(x=>eq(breakfastRegister(x).rows[0].remaining,1))(x));
test("over serving rejected",()=>(x=>eq(breakfastRegister({...x,served:[{...x.served[0],quantity:3}]}).reason,'SERVING_REVIEW'))(x));
test("no guest names",()=>(x=>eq(breakfastRegister(x).containsGuestNames,false))(x));
