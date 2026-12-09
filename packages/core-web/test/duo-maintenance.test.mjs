import test from 'node:test';import assert from 'node:assert/strict';
import {maintenanceWork} from '../src/operations/duo-maintenance.mjs';
const eq=assert.equal;
const m={"asset":{"organizationId":"o","siteId":"h","appId":"naxa-hotel","id":"asset"},"ticket":{"organizationId":"o","siteId":"h","appId":"naxa-hotel","id":"t","assetId":"asset","version":1,"state":"awaiting_inspection","assigneeId":"tech"},"actor":{"organizationId":"o","siteId":"h","appId":"naxa-hotel","id":"mgr","role":"manager"},"event":{"id":"e","expectedVersion":1,"at":100,"action":"close","inspectionRef":"ref","inspectionPassed":true},"seenIds":[]};
test("inspected work can prepare closure without releasing room",()=>{const x=maintenanceWork(m);eq(x.to,'closed');eq(x.roomAvailability,'unchanged')});
test("inspection and role required",()=>{eq(maintenanceWork({...m,event:{...m.event,inspectionPassed:false}}).reason,'INSPECTION_REQUIRED');eq(maintenanceWork({...m,actor:{...m.actor,role:'technician'}}).reason,'TRANSITION_DENIED')});
test("cross-app asset denied",()=>eq(maintenanceWork({...m,asset:{...m.asset,appId:'campus237'}}).reason,'INVALID_CONTEXT'));
test("same maintenance contract for school",()=>eq(maintenanceWork({...m,asset:{...m.asset,appId:'campus237'},ticket:{...m.ticket,appId:'campus237'},actor:{...m.actor,appId:'campus237'}}).to,'closed'));
