import test from 'node:test';import assert from 'node:assert/strict';import {libraryReservation} from '../src/library-reservation.mjs';
const eq=assert.equal;const x={"title":{"schoolId":"s","id":"t","status":"active"},"student":{"schoolId":"s","id":"st","active":true,"loanEligible":true},"actor":{"schoolId":"s","id":"u","role":"librarian"},"request":{"id":"r","titleId":"t","studentId":"st"},"queue":[],"now":100};
test("queue candidate",()=>(x=>eq(libraryReservation(x).indicativePosition,1))(x));
test("duplicate active reservation denied",()=>(x=>eq(libraryReservation({...x,queue:[{id:'q',titleId:'t',schoolId:'s',studentId:'st',status:'waiting'}]}).reason,'ALREADY_RESERVED'))(x));
test("foreign student denied",()=>(x=>eq(libraryReservation({...x,student:{...x.student,schoolId:'other'}}).status,'rejected'))(x));
