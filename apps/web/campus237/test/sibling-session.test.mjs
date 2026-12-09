import test from 'node:test';import assert from 'node:assert/strict';import {siblingSession} from '../src/sibling-session.mjs';
const eq=assert.equal;const x={"parent":{"id":"p","status":"active"},"actor":{"id":"p","role":"parent"},"year":{"schoolId":"s","id":"y","open":true},"children":[{"schoolId":"s","id":"a","dossierRef":"da","feeStatementId":"fa"},{"schoolId":"s","id":"b","dossierRef":"db","feeStatementId":"fb"}],"grants":[{"schoolId":"s","parentId":"p","childId":"a","status":"verified","enrolmentAllowed":true},{"schoolId":"s","parentId":"p","childId":"b","status":"verified","enrolmentAllowed":true}]};
test("two separate records",()=>(x=>eq(siblingSession(x).records.length,2))(x));
test("unauthorized sibling denied",()=>(x=>eq(siblingSession({...x,grants:[x.grants[0]]}).reason,'CHILD_SCOPE'))(x));
test("no combined payment",()=>(x=>eq(siblingSession(x).mergedPayment,false))(x));
