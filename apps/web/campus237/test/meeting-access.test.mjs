import test from 'node:test';import assert from 'node:assert/strict';import {meetingAccess} from '../src/meeting-access.mjs';
const eq=assert.equal;const x={"meeting":{"schoolId":"s","id":"m","organizerId":"h","mode":"video","state":"confirmed","start":10,"end":50},"actor":{"id":"p"},"invitation":{"schoolId":"s","meetingId":"m","actorId":"p","status":"accepted","identityVerified":true,"expiresAt":50},"now":20};
test("waiting room not direct admission",()=>(x=>eq(meetingAccess(x).requiresHostAdmission,true))(x));
test("transferred invitation denied",()=>(x=>eq(meetingAccess({...x,actor:{id:'q'}}).status,'denied'))(x));
test("expired meeting denied",()=>(x=>eq(meetingAccess({...x,now:50}).status,'denied'))(x));
