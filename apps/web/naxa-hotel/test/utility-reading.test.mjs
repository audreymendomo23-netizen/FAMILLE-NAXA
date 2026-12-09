import test from 'node:test';import assert from 'node:assert/strict';import {utilityReading} from '../src/utility-reading.mjs';
const eq=assert.equal;const x={"meter":{"organizationId":"o","siteId":"s","id":"m","unit":"water_litre"},"previous":{"id":"p","meterId":"m","value":100,"at":1},"reading":{"id":"r","meterId":"m","value":140,"at":2},"actor":{"organizationId":"o","siteId":"s","id":"a","role":"maintenance"},"policy":{"meterId":"m","status":"approved","version":"v","maxDelta":30}};
test("delta alert",()=>(x=>eq(utilityReading(x).alert,true))(x));
test("reverse meter needs review",()=>(x=>eq(utilityReading({...x,reading:{...x.reading,value:90}}).status,'review_required'))(x));
test("missing policy denied",()=>(x=>eq(utilityReading({...x,policy:null}).reason,'POLICY_REQUIRED'))(x));
