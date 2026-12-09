import test from 'node:test';import assert from 'node:assert/strict';import {reenrolmentDraft} from '../src/reenrolment-draft.mjs';
const eq=assert.equal;const x={"previous":{"schoolId":"s","id":"r","studentId":"c","yearId":"y","state":"ENR-11"},"student":{"schoolId":"s","id":"c"},"actor":{"schoolId":"s","id":"a","role":"admissions"},"newYear":{"schoolId":"s","id":"y2","open":true},"feeStatement":{"schoolId":"s","yearId":"y2","id":"f","status":"approved"},"updates":{"contactRef":"new"}};
test("new year retains history",()=>(x=>eq(reenrolmentDraft(x).preservePriorRecord,true))(x));
test("same year denied",()=>(x=>eq(reenrolmentDraft({...x,newYear:{...x.newYear,id:'y'}}).status,'rejected'))(x));
test("no official matricule invented",()=>(x=>eq(reenrolmentDraft(x).officialMatriculeCreated,false))(x));
