import test from 'node:test';import assert from 'node:assert/strict';import {schoolNotification} from '../src/school-notification.mjs';
const eq=assert.equal;const x={"event":{"id":"e","schoolId":"s","studentId":"st","status":"committed","type":"grade_published"},"recipient":{"id":"p","status":"active"},"grant":{"parentId":"p","schoolId":"s","studentId":"st","active":true,"permissions":["grades"],"expiresAt":200},"now":100};
test("generic notification",()=>(x=>eq(schoolNotification(x).containsSensitiveDetails,false))(x));
test("uncommitted event denied",()=>(x=>eq(schoolNotification({...x,event:{...x.event,status:'pending'}}).status,'denied'))(x));
test("foreign parent denied",()=>(x=>eq(schoolNotification({...x,recipient:{...x.recipient,id:'other'}}).status,'denied'))(x));
