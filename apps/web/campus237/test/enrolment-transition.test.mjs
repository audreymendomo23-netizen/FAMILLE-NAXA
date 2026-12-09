import test from 'node:test';import assert from 'node:assert/strict';
import {enrolmentTransition} from '../src/enrolment-transition.mjs';
const eq=assert.equal;
const record={"id":"r","schoolId":"s","studentId":"child","yearId":"year","version":1,"state":"ENR-08"},actor={"id":"f","schoolId":"s","role":"finance"},proof={"reference":"p","schoolId":"s","recordId":"r","source":"authoritative_channel","settlementConfirmed":true,"settlementId":"tx"},enrol={"record":{"id":"r","schoolId":"s","studentId":"child","yearId":"year","version":1,"state":"ENR-08"},"actor":{"id":"f","schoolId":"s","role":"finance"},"proof":{"reference":"p","schoolId":"s","recordId":"r","source":"authoritative_channel","settlementConfirmed":true,"settlementId":"tx"},"action":"confirm_payment","expectedVersion":1,"at":100};
test("confirmed evidence prepares payment transition",()=>eq(enrolmentTransition(enrol).to,'ENR-09'));
test("image or declaration alone rejected",()=>eq(enrolmentTransition({...enrol,proof:{...proof,source:'image'}}).reason,'PAYMENT_NOT_CONFIRMED'));
test("wrong school and stale version rejected",()=>{eq(enrolmentTransition({...enrol,actor:{...actor,schoolId:'other'}}).reason,'SCOPE_OR_VERSION');eq(enrolmentTransition({...enrol,expectedVersion:0}).reason,'SCOPE_OR_VERSION')});
test("no final enrolment before conditions",()=>{const x={...enrol,record:{...record,state:'ENR-09'},actor:{...actor,role:'director'},action:'confirm_enrolment'};eq(enrolmentTransition(x).reason,'CONDITIONS_NOT_MET');eq(enrolmentTransition({...x,proof:{...proof,conditionsSatisfied:true}}).to,'ENR-10')});
