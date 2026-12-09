import test from 'node:test';import assert from 'node:assert/strict';import {transportScan} from '../src/transport-scan.mjs';
const eq=assert.equal;
const b={"trip":{"id":"trip","schoolId":"s","vehicleId":"v","status":"active"},"assignment":{"active":true,"tripId":"trip","schoolId":"s","studentId":"child","stopIds":["stop"]},"actor":{"id":"a","schoolId":"s","tripId":"trip","role":"bus_attendant","deviceId":"d"},"event":{"id":"e","deviceId":"d","studentId":"child","stopId":"stop","direction":"board","badgeVerified":true,"at":100,"online":false},"seenIds":[]};
test("offline boarding remains pending",()=>{const q=transportScan(b);eq(q.status,'offline_pending');eq(q.notification,'await_server_confirmation')});
test("wrong child or stop denied",()=>{eq(transportScan({...b,event:{...b.event,studentId:'other'}}).reason,'INVALID_SCAN');eq(transportScan({...b,event:{...b.event,stopId:'other'}}).reason,'INVALID_SCAN')});
test("alighting requires previous boarding",()=>{const x={...b,event:{...b.event,direction:'alight',online:true}};eq(transportScan(x).reason,'MISSING_BOARDING');eq(transportScan({...x,previous:{tripId:'trip',studentId:'child',direction:'board',at:1}}).status,'ready_for_server_transaction')});
test("duplicate scan rejected",()=>eq(transportScan({...b,seenIds:['e']}).reason,'INVALID_SCAN'));
