import test from 'node:test';import assert from 'node:assert/strict';import {classAttendance} from '../src/class-attendance.mjs';
const eq=assert.equal;const x={"lesson":{"schoolId":"s","id":"l","classId":"c","teacherId":"a","state":"in_progress"},"student":{"schoolId":"s","id":"st","classId":"c","active":true},"actor":{"schoolId":"s","id":"a","role":"teacher"},"event":{"id":"e","state":"present","source":"class_register","at":100},"prior":[]};
test("class attendance prepared",()=>(x=>eq(classAttendance(x).state,'present'))(x));
test("gate record not class record",()=>(x=>eq(classAttendance({...x,event:{...x.event,source:'gate'}}).status,'rejected'))(x));
test("foreign class denied",()=>(x=>eq(classAttendance({...x,student:{...x.student,classId:'x'}}).status,'rejected'))(x));
