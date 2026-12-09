import test from 'node:test';import assert from 'node:assert/strict';import {learningPlan} from '../src/learning-plan.mjs';
const eq=assert.equal;const x={"lesson":{"schoolId":"s","id":"l","classId":"cl","subjectId":"sub","teacherId":"t"},"actor":{"schoolId":"s","id":"t","role":"teacher"},"programme":{"schoolId":"s","subjectId":"sub","status":"approved","version":"v","objectiveIds":["o1"]},"plan":{"id":"p","lessonId":"l","themeRef":"th","objectiveIds":["o1"],"homeworkRefs":["h"]}};
test("programme linked",()=>(x=>eq(learningPlan(x).deliveryConfirmed,false))(x));
test("unapproved objective",()=>(x=>eq(learningPlan({...x,plan:{...x.plan,objectiveIds:['other']}}).status,'rejected'))(x));
test("other teacher",()=>(x=>eq(learningPlan({...x,actor:{...x.actor,id:'other'}}).status,'rejected'))(x));
