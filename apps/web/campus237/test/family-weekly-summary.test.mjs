import test from 'node:test';import assert from 'node:assert/strict';import {familyWeeklyCore,familyWeeklySummary} from '../src/family-weekly-summary.mjs';
const eq=assert.equal;const x={"context":{"level":2,"appId":"campus237","status":"active","expiresAt":500,"subscriptionActive":true,"grants":[{"childId":"st","schoolId":"s","active":true,"permissions":["weekly_summary","attendance"]}]},"child":{"schoolId":"s","id":"st"},"period":{"id":"p","start":100,"end":200},"events":[{"schoolId":"s","id":"e","studentId":"st","kind":"attendance","state":"present","at":120,"status":"published"},{"schoolId":"s","id":"g","studentId":"st","kind":"grade","at":130,"status":"published"}],"now":250};
const auth=(ctx,res,child,now)=>ctx.subscriptionActive===true&&ctx.expiresAt>now&&ctx.grants.some(g=>g.active&&g.childId===child.id&&g.schoolId===child.schoolId&&g.permissions.includes(res));
test("authorized source count",()=>(x=>eq(familyWeeklyCore(x,auth).counts.attendance.present,1))(x));
test("ungranted grade excluded",()=>(x=>eq(familyWeeklyCore(x,auth).sourceRefs.length,1))(x));
test("foreign school rejected",()=>(x=>eq(familyWeeklyCore({...x,events:[{...x.events[0],schoolId:'z'}]},auth).reason,'INVALID_EVENT'))(x));
test('real parental access filters weekly summary',()=>assert.deepEqual(familyWeeklySummary(x).sourceRefs,['e']));
