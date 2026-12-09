import test from 'node:test';import assert from 'node:assert/strict';import {familyAssistantCore,familyAssistant} from '../src/family-assistant.mjs';
const eq=assert.equal;const x={"context":{"level":2,"appId":"campus237","status":"active","userId":"p","expiresAt":200,"subscriptionActive":true,"grants":[{"childId":"st","schoolId":"s","active":true,"permissions":["family_ai","balance","recommended_revision","resource_recommendations","grades"]}]},"child":{"id":"st","schoolId":"s"},"intent":"fees","snapshot":{"studentId":"st","schoolId":"s","category":"fees","status":"published","ref":"r","asOf":90,"items":[{"id":"i","label":"Tuition","sourceRef":"f","amountXaf":1000,"dueAt":150}]},"now":100};
const authorize=(ctx,r,c,now)=>ctx.subscriptionActive===true&&ctx.expiresAt>now&&ctx.grants.some(g=>g.active&&g.childId===c.id&&g.schoolId===c.schoolId&&g.permissions.includes(r));
test("authorized balance answer",()=>(x=>eq(familyAssistantCore(x,authorize).items[0].amountXaf,1000))(x));
test("premium expired",()=>(x=>eq(familyAssistantCore({...x,now:200},authorize).status,'unavailable'))(x));
test("foreign child data blocked",()=>(x=>eq(familyAssistantCore({...x,snapshot:{...x.snapshot,studentId:'other'}},authorize).status,'unavailable'))(x));
test('actual parentAccess authorizes only linked child',()=>assert.equal(familyAssistant(x).items[0].amountXaf,1000));
