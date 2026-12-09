import test from 'node:test';import assert from 'node:assert/strict';import {meetingWorkflow} from '../src/meeting-workflow.mjs';
const eq=assert.equal;const x={"meeting":{"schoolId":"s","id":"m","organizerId":"u","agendaRef":"a","mode":"video","start":200,"end":300,"version":1,"state":"draft"},"actor":{"id":"u"},"event":{"id":"e","expectedVersion":1,"action":"schedule"},"mandate":{"schoolId":"s","actorId":"u","active":true,"meetingAllowed":true},"now":100};
test("schedule meeting",()=>(x=>eq(meetingWorkflow(x).to,'scheduled'))(x));
test("expired meeting schedule denied",()=>(x=>eq(meetingWorkflow({...x,now:200}).reason,'TIME_WINDOW'))(x));
test("mandate revoked denied",()=>(x=>eq(meetingWorkflow({...x,mandate:{...x.mandate,active:false}}).status,'rejected'))(x));
