import test from 'node:test';import assert from 'node:assert/strict';
import {portfolioAppend} from '../src/portfolio-append.mjs';
const eq=assert.equal;
const po={"portfolio":{"id":"p","studentId":"child"},"actor":{"id":"d","schoolId":"s","role":"director"},"event":{"id":"e","portfolioId":"p","studentId":"child","issuerSchoolId":"s","documentRef":"doc","periodId":"period","integrityHash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","signatureRef":"sig","signatureVerified":true,"issuerAuthorized":true,"issuedAt":200,"kind":"issuance"},"previousEvents":[]};
test("institutional issuance prepared without mutation",()=>eq(portfolioAppend(po).status,'ready_for_append_only_transaction'));
test("signature not verified denied",()=>eq(portfolioAppend({...po,event:{...po.event,signatureVerified:false}}).reason,'INVALID_ISSUANCE'));
test("rectification links original issuer",()=>{const x={...po,event:{...po.event,kind:'rectification',targetEventId:'old',reasonRef:'reason'},previousEvents:[{...po.event,id:'old',issuedAt:100}]};eq(portfolioAppend(x).targetEventId,'old');eq(portfolioAppend({...x,previousEvents:[{...x.previousEvents[0],issuerSchoolId:'other'}]}).reason,'INVALID_RECTIFICATION')});
test("duplicate event denied",()=>eq(portfolioAppend({...po,previousEvents:[po.event]}).reason,'DUPLICATE_EVENT'));
