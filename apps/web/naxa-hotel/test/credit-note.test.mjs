import test from 'node:test';import assert from 'node:assert/strict';import {creditNote} from '../src/credit-note.mjs';
const eq=assert.equal;const x={"invoice":{"organizationId":"o","siteId":"s","id":"i","number":"n","status":"issued","currency":"XAF","totalXaf":5000},"actor":{"organizationId":"o","siteId":"s","id":"u","role":"finance_manager"},"request":{"id":"r","invoiceId":"i","reasonRef":"reason","approvalRef":"ap","amountXaf":1000},"priorNotes":[]};
test("original retained",()=>(x=>eq(creditNote(x).originalPreserved,true))(x));
test("over credit",()=>(x=>eq(creditNote({...x,request:{...x.request,amountXaf:6000}}).reason,'CREDIT_EXCEEDS_INVOICE'))(x));
test("cumulative cap",()=>(x=>eq(creditNote({...x,priorNotes:[{...x.invoice,id:'other',invoiceId:'i',amountXaf:4500}]}).reason,'CREDIT_EXCEEDS_INVOICE'))(x));
