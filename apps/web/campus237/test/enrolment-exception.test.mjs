import test from 'node:test';import assert from 'node:assert/strict';import {enrolmentException} from '../src/enrolment-exception.mjs';
const eq=assert.equal;const x={"record":{"schoolId":"s","id":"r","studentId":"c","yearId":"y","version":1,"state":"ENR-01"},"actor":{"schoolId":"s","id":"a","role":"admissions"},"event":{"id":"e","expectedVersion":1,"action":"identity_incomplete"},"proof":{"schoolId":"s","recordId":"r","reference":"p","reasonRef":"r"}};
test("incomplete identity",()=>(x=>eq(enrolmentException(x).to,'ENR-02'))(x));
test("refusal needs director",()=>(x=>eq(enrolmentException({...x,event:{...x.event,action:'refuse'}}).status,'rejected'))(x));
test("documents return to duplicate review",()=>(x=>eq(enrolmentException({...x,record:{...x.record,state:'ENR-12'},event:{...x.event,action:'documents_completed'},proof:{...x.proof,requiredFieldsComplete:true}}).to,'ENR-03'))(x));
