import test from 'node:test';import assert from 'node:assert/strict';import {admissionVisit} from '../src/admission-visit.mjs';
const eq=assert.equal;const x={"visit":{"id":"v","schoolId":"s","parentId":"p","slotId":"sl","level":"primary","version":1,"state":"draft"},"slot":{"id":"sl","schoolId":"s","start":200,"end":300,"status":"published","capacity":2,"confirmedCount":0},"actor":{"id":"p","role":"parent"},"event":{"id":"e","expectedVersion":1,"action":"request"},"now":100};
test("private visit request",()=>(x=>eq(admissionVisit(x).notifyCurrentSchool,false))(x));
test("full slot rejected",()=>(x=>eq(admissionVisit({...x,slot:{...x.slot,confirmedCount:2}}).reason,'TRANSITION_DENIED'))(x));
test("foreign parent denied",()=>(x=>eq(admissionVisit({...x,actor:{...x.actor,id:'q'}}).status,'rejected'))(x));
