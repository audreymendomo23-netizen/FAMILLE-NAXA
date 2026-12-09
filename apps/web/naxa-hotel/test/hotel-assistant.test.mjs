import test from 'node:test';import assert from 'node:assert/strict';import {hotelAssistantCore,hotelAssistant} from '../src/hotel-assistant.mjs';
const eq=assert.equal;const x={"snapshot":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","ref":"r","date":"2026-12-09","status":"verified","asOf":90,"arrivals":2,"departures":1,"sellableRooms":10,"occupiedRooms":7,"priorityCleaning":2,"openFaults":1,"unpaidXaf":2000},"actor":{"organizationId":"o","siteIds":["s"],"role":"manager"},"intent":"free_rooms","lang":"fr","now":100,"maxAgeMs":30};
const mock=({snapshot,actor,now,maxAgeMs})=>actor.siteIds.includes(snapshot.siteId)?{status:now-snapshot.asOf>maxAgeMs?'stale':'prepared',metrics:snapshot,asOf:snapshot.asOf,occupancyPercent:70}:{status:'unavailable'};
test("free rooms from snapshot",()=>(x=>eq(hotelAssistantCore(x,mock).value,3))(x));
test("stale snapshot disclosed",()=>(x=>eq(hotelAssistantCore({...x,now:200},mock).stale,true))(x));
test("foreign hotel denied",()=>(x=>eq(hotelAssistantCore({...x,actor:{...x.actor,siteIds:['other']}},mock).status,'unavailable'))(x));
test('actual hotelBriefing returns free rooms',()=>assert.equal(hotelAssistant(x).value,3));
