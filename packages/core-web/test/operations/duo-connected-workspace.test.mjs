import test from 'node:test';import assert from 'node:assert/strict';import {createConnectedWorkspace} from '../../src/operations/duo-connected-workspace.mjs';
const eq=assert.equal;
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const c={"appId":"naxa-hotel","organizationId":"00000000-0000-4000-8000-000000000001","siteId":"00000000-0000-4000-8000-000000000002","aggregateId":"00000000-0000-4000-8000-000000000003","commandId":"00000000-0000-4000-8000-000000000004","action":"room.transition","expectedVersion":1},s={"appId":"naxa-hotel","organizationId":"00000000-0000-4000-8000-000000000001","userId":"00000000-0000-4000-8000-000000000005","deviceId":"00000000-0000-4000-8000-000000000006","status":"active","deviceActive":true,"siteIds":["00000000-0000-4000-8000-000000000002"],"permissions":["room.transition"],"expiresAt":200};
const fixture=(over={})=>{const rows=[];const queue={enqueue:async(s,c)=>rows.push({command:c,status:'pending'}),list:async()=>rows,sync:async()=>({status:'acknowledged',removed:true})};return createConnectedWorkspace({appId:c.appId,siteId:c.siteId,getSession:async()=>s,loadReferences:async()=>[c],queue,send:async()=>null,clock:()=>100,...over})};
const reject=async f=>{let denied=false;try{await f()}catch{denied=true}eq(denied,true)};
test("authorized command available",async()=>eq((await fixture().list()).available.length,1));
test("foreign site reference hidden",async()=>eq((await fixture({loadReferences:async()=>[{...c,siteId:id(9)}]}).list()).available.length,0));
test("unknown reference rejected",async()=>reject(()=>fixture().enqueue(id(9))));
test("enqueue then sync",async()=>{const w=fixture();eq((await w.enqueue(c.commandId)).status,'pending');eq((await w.list()).pending.length,1);eq((await w.sync(c.commandId)).removed,true)});
test("expired identity refused",async()=>reject(()=>fixture({clock:()=>200}).list()));
test("identity switch during load refused",async()=>{let a=s;const w=fixture({getSession:async()=>a,loadReferences:async()=>{a={...s,userId:id(9)};return[c]}});await reject(()=>w.list())});
test("duplicate reference rejected",async()=>reject(()=>fixture({loadReferences:async()=>[c,c]}).enqueue(c.commandId)));

test('duplicate reference hidden, even if one looks valid',async()=>eq((await fixture({loadReferences:async()=>[c,{...c,siteId:id(9)}]}).list()).available.length,0));
