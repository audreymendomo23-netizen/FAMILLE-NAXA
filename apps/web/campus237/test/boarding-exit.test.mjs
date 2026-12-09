import test from 'node:test';import assert from 'node:assert/strict';import {boardingExit} from '../src/boarding-exit.mjs';
const eq=assert.equal;const x={"assignment":{"id":"a","schoolId":"s","studentId":"c","status":"confirmed"},"permission":{"id":"p","assignmentId":"a","schoolId":"s","studentId":"c","version":1,"start":100,"end":200,"state":"approved","guardianAuthorizationVerified":true},"actor":{"id":"a","schoolId":"s","role":"boarding_agent"},"event":{"id":"e","expectedVersion":1,"at":150,"action":"exit","identityVerified":true,"pickupVerified":true},"priorIds":[]};
test("approved exit",()=>(x=>eq(boardingExit(x).to,'out'))(x));
test("unverified pickup denied",()=>(x=>eq(boardingExit({...x,event:{...x.event,pickupVerified:false}}).reason,'EXIT_NOT_AUTHORIZED'))(x));
test("late return recorded",()=>(x=>eq(boardingExit({...x,permission:{...x.permission,state:'out',exitedAt:150},event:{...x.event,action:'return',at:250}}).lateReturn,true))(x));
