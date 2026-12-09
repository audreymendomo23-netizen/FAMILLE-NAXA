import test from 'node:test';import assert from 'node:assert/strict';import {supervisedStudy} from '../src/supervised-study.mjs';
const eq=assert.equal;const x={"lesson":{"schoolId":"s","id":"l","classId":"c","state":"absence_confirmed","version":1},"actor":{"schoolId":"s","id":"a","role":"academic_supervisor"},"event":{"id":"e","expectedVersion":1,"activity":"supervised_study","start":100,"end":200},"supervisor":{"schoolId":"s","id":"sup","classId":"c","assignmentVerified":true}};
test("supervised activity planned",()=>(x=>eq(supervisedStudy(x).actualStartConfirmed,false))(x));
test("unverified supervisor denied",()=>(x=>eq(supervisedStudy({...x,supervisor:{...x.supervisor,assignmentVerified:false}}).status,'rejected'))(x));
test("wrong class denied",()=>(x=>eq(supervisedStudy({...x,supervisor:{...x.supervisor,classId:'other'}}).status,'rejected'))(x));
