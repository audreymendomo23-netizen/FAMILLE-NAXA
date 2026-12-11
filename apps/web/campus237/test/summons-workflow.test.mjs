import test from 'node:test';import assert from 'node:assert/strict';import {summonsCore,prepareSummons} from '../src/summons-workflow.mjs';
const eq=assert.equal;const x={"summons":{"id":"s","schoolId":"school","studentId":"child","parentId":"p","version":1,"mode":"in_person","start":200,"end":300,"state":"issued"},"actor":{"id":"p","role":"parent","context":{"parentId":"p","level":2,"appId":"campus237","status":"active","expiresAt":1000,"grants":[{"childId":"child","schoolId":"school","active":true,"permissions":["convocations"]}]}},"event":{"id":"e","expectedVersion":1,"action":"acknowledge"},"now":100};
const parentAccess=(ctx,res,child,now)=>ctx?.level===2&&ctx.expiresAt>now&&ctx.grants.some(g=>g.childId===child.id&&g.schoolId===child.schoolId&&g.active&&g.permissions.includes(res));
test("authorized parent acknowledges",()=>(x=>eq(summonsCore(x,parentAccess).to,'acknowledged'))(x));
test("wrong parent blocked",()=>(x=>eq(summonsCore({...x,actor:{...x.actor,id:'other'}},parentAccess).status,'rejected'))(x));
test("no child grant blocked",()=>(x=>eq(summonsCore({...x,actor:{...x.actor,context:{...x.actor.context,grants:[]}}},parentAccess).status,'rejected'))(x));
test("notification excludes sensitive reason",()=>(x=>eq(summonsCore(x,parentAccess).notification.containsSensitiveReason,false))(x));
test('real ACCESS parent gate',()=>assert.equal(prepareSummons(x).to,'acknowledged'));

test('unbound or foreign parental session rejected even with a valid child grant',()=>{for(const parentId of [undefined,'other'])assert.equal(prepareSummons({...x,actor:{...x.actor,context:{...x.actor.context,parentId}}}).status,'rejected')});
