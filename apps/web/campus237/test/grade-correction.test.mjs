import test from 'node:test';import assert from 'node:assert/strict';import {gradeCorrection} from '../src/grade-correction.mjs';
const eq=assert.equal;const x={"published":{"schoolId":"s","id":"r","studentId":"st","evaluationId":"ev","teacherId":"a","version":1,"status":"published","maximum":20,"score":10},"request":{"id":"q","resultId":"r","expectedVersion":1,"reasonRef":"reason","newScore":12},"actor":{"schoolId":"s","id":"a","role":"teacher"},"approval":{"schoolId":"s","requestId":"q","status":"approved","approverId":"d","authorityVerified":true,"approvedScore":12,"ref":"ap"}};
test("preserves old score",()=>(x=>eq(gradeCorrection(x).previousScore,10))(x));
test("approval bound to score",()=>(x=>eq(gradeCorrection({...x,approval:{...x.approval,approvedScore:13}}).reason,'APPROVAL_REQUIRED'))(x));
test("self approval denied",()=>(x=>eq(gradeCorrection({...x,approval:{...x.approval,approverId:'a'}}).reason,'APPROVAL_REQUIRED'))(x));
