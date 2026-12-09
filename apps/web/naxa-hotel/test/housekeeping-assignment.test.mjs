import test from 'node:test';import assert from 'node:assert/strict';import {housekeepingAssignment} from '../src/housekeeping-assignment.mjs';
const eq=assert.equal;const x={"organizationId":"o","siteId":"s","actor":{"organizationId":"o","siteId":"s","role":"governor"},"rooms":[{"organizationId":"o","siteId":"s","id":"r","state":"vacant_dirty","cleanMinutes":30,"arrivalAt":200},{"organizationId":"o","siteId":"s","id":"r2","state":"vacant_dirty","cleanMinutes":30,"arrivalAt":300}],"employees":[{"organizationId":"o","siteId":"s","id":"e","onDuty":true,"capacityMinutes":40,"assignedMinutes":0}],"now":100};
test("priority arrival",()=>(x=>eq(housekeepingAssignment(x).assignments[0].roomId,'r'))(x));
test("capacity shortage explicit",()=>(x=>eq(housekeepingAssignment(x).unassigned[0],'r2'))(x));
test("foreign room rejected",()=>(x=>eq(housekeepingAssignment({...x,rooms:[{...x.rooms[0],siteId:'other'}]}).status,'review_required'))(x));
