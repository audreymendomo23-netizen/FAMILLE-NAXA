import test from 'node:test';import assert from 'node:assert/strict';import {employeeAttendance} from '../../src/operations/duo-employee-attendance.mjs';
const eq=assert.equal;const x={"employee":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"e","status":"active"},"shift":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"sh","employeeId":"e","start":100,"end":200},"actor":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"u","role":"employee","employeeId":"e"},"event":{"id":"ev","action":"in","at":90,"identityVerified":true},"history":[]};
test("early clock flagged not rejected",()=>(x=>eq(employeeAttendance(x).outsidePlannedShift,true))(x));
test("unverified identity denied",()=>(x=>eq(employeeAttendance({...x,event:{...x.event,identityVerified:false}}).status,'rejected'))(x));
test("checkout without prior in denied",()=>(x=>eq(employeeAttendance({...x,event:{...x.event,action:'out'}}).reason,'ORDER_REVIEW'))(x));
