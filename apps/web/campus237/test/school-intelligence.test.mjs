import test from 'node:test';import assert from 'node:assert/strict';import {schoolIntelligence} from '../src/school-intelligence.mjs';
const eq=assert.equal;const x={"schoolId":"s","period":"p","actor":{"schoolId":"s","role":"director"},"snapshot":{"schoolId":"s","period":"p","status":"verified","asOf":95,"attendancePresent":90,"attendanceExpected":100,"lessonsCompleted":7,"lessonsExpected":10,"evaluationsPublished":5,"evaluationsExpected":10},"policy":{"schoolId":"s","status":"approved","version":"v","maxAgeMs":10,"thresholds":{"attendance":80,"course_delivery":80,"evaluation_publication":80}},"now":100};
test("aggregate suggestions require human review",()=>(x=>{const z=schoolIntelligence(x);eq(z.suggestions.length,2);eq(z.automaticDecision,false)})(x));
test("stale snapshot no suggestions",()=>(x=>eq(schoolIntelligence({...x,now:200}).suggestions.length,0))(x));
test("zero denominator unavailable ratio",()=>(x=>eq(schoolIntelligence({...x,snapshot:{...x.snapshot,attendanceExpected:0,attendancePresent:0}}).ratios[0].value,null))(x));
test("other school denied",()=>(x=>eq(schoolIntelligence({...x,actor:{...x.actor,schoolId:'other'}}).status,'unavailable'))(x));
