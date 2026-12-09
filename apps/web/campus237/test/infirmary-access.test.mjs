import test from 'node:test';import assert from 'node:assert/strict';import {infirmaryAccess} from '../src/infirmary-access.mjs';
const eq=assert.equal;const x={"record":{"schoolId":"s","id":"r","studentId":"st","clinicalRef":"clinical","instructionRef":"instruction"},"actor":{"schoolId":"s","id":"t","role":"teacher"},"purpose":"practical_instruction","grant":{"schoolId":"s","actorId":"t","recordId":"r","studentId":"st","purpose":"practical_instruction","active":true,"expiresAt":100,"minimumInstructionApproved":true},"now":10};
test("teacher only instruction",()=>(x=>eq(infirmaryAccess(x).reference,'instruction'))(x));
test("teacher clinical denied",()=>(x=>eq(infirmaryAccess({...x,purpose:'clinical',grant:{...x.grant,purpose:'clinical'}}).reason,'PURPOSE_DENIED'))(x));
test("expired access denied",()=>(x=>eq(infirmaryAccess({...x,now:100}).status,'denied'))(x));
