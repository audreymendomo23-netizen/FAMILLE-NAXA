import test from 'node:test';import assert from 'node:assert/strict';import {disciplineDecision} from '../src/discipline-decision.mjs';
const eq=assert.equal;const x={"incident":{"id":"i","schoolId":"s","studentId":"c","status":"reviewed","version":1},"actor":{"id":"a","schoolId":"s","role":"director","delegationVerified":true},"decision":{"id":"d","incidentId":"i","expectedVersion":1,"reasonRef":"r","evidenceRef":"e","humanApproved":true,"measure":"warning"},"policy":{"schoolId":"s","status":"approved","version":"v","allowedMeasures":["warning"]}};
test("human decision only",()=>(x=>eq(disciplineDecision(x).appealAvailable,true))(x));
test("automatic decision blocked",()=>(x=>eq(disciplineDecision({...x,decision:{...x.decision,humanApproved:false}}).status,'rejected'))(x));
test("unapproved measure blocked",()=>(x=>eq(disciplineDecision({...x,decision:{...x.decision,measure:'other'}}).status,'rejected'))(x));
