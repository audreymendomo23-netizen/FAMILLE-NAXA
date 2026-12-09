import test from 'node:test';import assert from 'node:assert/strict';import {safetyReview} from '../src/safety-review.mjs';
const eq=assert.equal;const x={"signal":{"id":"x","schoolId":"s","cameraId":"c","zoneId":"z","eventType":"smoke","sourceApp":"naxa-security","sourceVerified":true,"confidence":0.9},"zone":{"id":"z","schoolId":"s","videoAuthorized":true,"cameraIds":["c"]},"actor":{"id":"a","schoolId":"s","role":"security_reviewer"},"review":{"signalId":"x","humanVerified":true,"outcome":"confirmed","ref":"r"}};
test("human reviewed event",()=>(x=>eq(safetyReview(x).automaticParentNotification,false))(x));
test("unauthorized zone denied",()=>(x=>eq(safetyReview({...x,zone:{...x.zone,videoAuthorized:false}}).status,'rejected'))(x));
test("biometric event excluded",()=>(x=>eq(safetyReview({...x,signal:{...x.signal,eventType:'face_recognition'}}).status,'rejected'))(x));
