import test from 'node:test';import assert from 'node:assert/strict';import {prepareCentralSupport,centralSupportRequest} from '../src/operations/duo-central-support.mjs';
const eq=assert.equal;const x={"actor":{"appId":"naxa-hotel","status":"active","userId":"u","organizationId":"o"},"draft":{"subject":"test","description":"synthetic","category":"technical","consent":true,"containsSensitiveDetails":false}};
const makeIdFactory=()=>{let n=0;return ()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`};const stub=(draft,makeId)=>({title:draft.subject,detail:draft.description,category:draft.category,createKey:makeId(),forwardKey:makeId(),ticket:null});
test("central request stays unforwarded",()=>(x=>eq(prepareCentralSupport({...x,makeId:makeIdFactory()},stub).forwarded,false))(x));
test("sensitive details rejected",()=>(x=>eq(prepareCentralSupport({...x,draft:{...x.draft,containsSensitiveDetails:true},makeId:makeIdFactory()},stub).status,'rejected'))(x));
test("duplicate keys rejected",()=>(x=>eq(prepareCentralSupport({...x,makeId:()=> '00000000-0000-4000-8000-000000000001'},stub).reason,'INVALID_IDEMPOTENCY_KEYS'))(x));
test('real ZIPPLE-derived support draft',()=>assert.equal(centralSupportRequest({...x,makeId:makeIdFactory()}).ticket.title,'test'));
