import test from 'node:test';import assert from 'node:assert/strict';import {hotelBriefing} from '../src/hotel-briefing.mjs';
const eq=assert.equal;const x={"snapshot":{"siteId":"s","organizationId":"o","date":"2026-12-09","status":"verified","asOf":90,"arrivals":2,"departures":3,"sellableRooms":10,"occupiedRooms":7,"priorityCleaning":3,"openFaults":1,"unpaidXaf":1000},"actor":{"organizationId":"o","siteIds":["s"],"role":"manager"},"now":100,"maxAgeMs":20};
test("weighted occupancy briefing",()=>(x=>eq(hotelBriefing(x).occupancyPercent,70))(x));
test("stale clearly identified",()=>(x=>eq(hotelBriefing({...x,now:200}).status,'stale'))(x));
test("foreign site denied",()=>(x=>eq(hotelBriefing({...x,actor:{...x.actor,siteIds:['other']}}).status,'unavailable'))(x));
