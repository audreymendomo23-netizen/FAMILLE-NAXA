import test from "node:test";
import assert from "node:assert/strict";
import {EVENTS,planNotifications} from "./notification-catalog.mjs";
const uuid=i=>"00000000-0000-4000-8000-"+String(i).padStart(12,"0");
const event={orgId:uuid(1),objectId:uuid(2),eventId:uuid(3),committed:true};
const candidate={accountId:uuid(4),orgId:event.orgId,objectId:event.objectId,eventId:event.eventId,active:true,authorized:true};
test("unique event codes",()=>assert.equal(new Set(EVENTS.map(x=>x.event)).size,EVENTS.length));
for(const rule of EVENTS){
 test(rule.event+" — exact grants, isolation, replay and minimization",()=>{
  const e={...event,type:rule.event};
  for(const {role,scope} of rule.recipients){
   const c={...candidate,role,scope,privateData:"do not serialize"};
   const plan=planNotifications(e,[c,c]);assert.equal(plan.length,1);
   assert.equal(plan[0].accountId,c.accountId);assert.equal(plan[0].privateData,undefined);
   assert.deepEqual(planNotifications(e,[c]),plan);
   for(const patch of [{active:false},{authorized:false},{orgId:uuid(9)},{objectId:uuid(9)},{eventId:uuid(9)},{scope:"invalid"},{role:"invalid"},{accountId:"bad"}])assert.deepEqual(planNotifications(e,[{...c,...patch}]),[]);
  }
  assert.throws(()=>planNotifications({...e,committed:false},[]));
 });
}
test("no associate camera/tenant data, no global support routing",()=>{
 for(const rule of EVENTS.filter(x=>x.event.startsWith("camera.")||x.event.startsWith("rent.")))assert.ok(!rule.recipients.some(x=>x.role==="associate"));
 assert.deepEqual(planNotifications({...event,type:"support.created"},[{...candidate,role:"support",scope:"org"}]),[]);
 assert.throws(()=>planNotifications({...event,type:"unlisted"},[]));
});
