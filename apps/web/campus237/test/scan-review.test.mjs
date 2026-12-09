import test from 'node:test';import assert from 'node:assert/strict';import {scanReview} from '../src/scan-review.mjs';
const eq=assert.equal;const x={"batch":{"schoolId":"s","id":"b","evaluationId":"e","teacherId":"t","maximum":20},"copy":{"schoolId":"s","id":"cp","batchId":"b","evaluationId":"e","studentId":"st","identityVerified":true,"expectedPages":1,"pages":[{"assetRef":"p","number":1,"readable":true}],"extractedScore":15,"confidence":0.95},"actor":{"schoolId":"s","id":"t","role":"teacher"},"review":{"copyId":"cp","humanVerified":true,"ref":"r","action":"accept","score":15},"policy":{"schoolId":"s","status":"approved","minimumConfidence":0.9}};
test("review does not publish",()=>(x=>eq(scanReview(x).publication,false))(x));
test("missing page",()=>(x=>eq(scanReview({...x,copy:{...x.copy,expectedPages:2}}).status,'review_required'))(x));
test("low confidence needs correction",()=>(x=>eq(scanReview({...x,copy:{...x.copy,confidence:.5}}).reason,'EXTRACTION_REVIEW_REQUIRED'))(x));
