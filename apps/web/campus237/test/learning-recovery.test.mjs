import test from 'node:test';import assert from 'node:assert/strict';import {learningRecovery} from '../src/learning-recovery.mjs';
const eq=assert.equal;const x={"lesson":{"schoolId":"s","id":"l","classId":"cl","subjectId":"sub","state":"not_delivered","missingMinutes":60},"recovery":{"schoolId":"s","id":"r","lessonId":"l","version":1,"state":"scheduled","replacementLessonId":"l2"},"actor":{"schoolId":"s","id":"u","role":"director"},"event":{"id":"e","expectedVersion":1,"action":"complete","replacementLessonId":"l2","deliveryVerified":true,"deliveredMinutes":30}};
test("partial lesson recovery",()=>(x=>eq(learningRecovery(x).remainingMinutes,30))(x));
test("unverified delivery denied",()=>(x=>eq(learningRecovery({...x,event:{...x.event,deliveryVerified:false}}).status,'rejected'))(x));
test("full lesson recovery",()=>(x=>eq(learningRecovery({...x,event:{...x.event,deliveredMinutes:60}}).to,'recovered'))(x));
