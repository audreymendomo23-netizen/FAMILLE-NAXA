import test from 'node:test';import assert from 'node:assert/strict';import {planShift} from '../src/operations/duo-shift.mjs';
const eq=assert.equal;
const sh={"employee":{"appId":"naxa-hotel","organizationId":"o","id":"e","active":true,"siteIds":["a","b"]},"actor":{"appId":"naxa-hotel","organizationId":"o","id":"m","role":"scheduler","siteIds":["a"]},"shift":{"appId":"naxa-hotel","organizationId":"o","id":"sh","employeeId":"e","siteId":"a","positionId":"desk","positionVerified":true,"start":100,"end":200},"existing":[],"approvedLeaves":[]};
test("valid assigned shift ready",()=>eq(planShift(sh).status,'ready_for_server_transaction'));
test("overlap across sites rejected",()=>eq(planShift({...sh,existing:[{...sh.shift,id:'old',siteId:'b',status:'confirmed',start:150,end:250}]}).reason,'SHIFT_OVERLAP'));
test("adjacent shift allowed",()=>eq(planShift({...sh,existing:[{...sh.shift,id:'old',status:'confirmed',start:0,end:100}]}).status,'ready_for_server_transaction'));
test("approved leave and foreign manager rejected",()=>{eq(planShift({...sh,approvedLeaves:[{...sh.shift,id:'leave',status:'approved'}]}).reason,'APPROVED_LEAVE');eq(planShift({...sh,actor:{...sh.actor,siteIds:['b']}}).reason,'INVALID_SCOPE_OR_SHIFT')});
