import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBusinessGateway} from './business-gateway.mjs';
const origin='https://naxa-zipple.pages.dev',guest='a'.repeat(64),ticket='b'.repeat(64);
const hash=s=>createHash('sha256').update(s).digest('hex');
const req=(body={app_id:'ZIPPLE',consent:true},auth='Guest '+guest,from=origin,action='guest_grillad_ticket')=>new Request('https://fixture.invalid/zipple-business/'+action,{method:'POST',headers:{origin:from,'content-type':'application/json',authorization:auth},body:JSON.stringify(body)});
const good=()=>({ticket,expires_at:new Date(Date.now()+600000).toISOString(),partner_count:2});
test('consented ZIPPLE guest gets only dedicated ticket, not its credentials',async()=>{
 const calls=[];const run=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async(name,args)=>{calls.push([name,args]);return good()}});
 const r=await run(req());assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 const body=await r.json();assert.deepEqual(calls,[['grillad_zipple_issue_ticket',{p_guest_hash:hash(guest)}]]);
 assert.equal(body.data.url,'https://grillad.pages.dev/#table='+ticket);assert.equal(body.data.partner_count,2);
 assert.ok(!JSON.stringify(body).includes(guest));assert.ok(!JSON.stringify(body).includes(hash(guest)));
});
test('missing consent, extra QR/table inputs, unauthorized origin and wrong auth denied before RPC',async()=>{
 let calls=0;const run=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async()=>{calls++;return good()}});
 for(const r of [req({app_id:'ZIPPLE',consent:false}),req({app_id:'ZIPPLE',consent:true,qr:guest}),req({app_id:'ZIPPLE',consent:true,table_id:'x'}),req(undefined,'Bearer '+guest),req(undefined,'Guest '+guest,'https://other.invalid')])assert.ok((await run(r)).status>=400);
 assert.equal(calls,0);
});
test('closed/expired guest or missing partner remains denied; no fabricated ticket',async()=>{
 const run=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async()=>{throw Error('GRILLAD_PARTNER_UNAVAILABLE')}});
 assert.equal((await run(req())).status,403);
 const invalid=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async()=>({...good(),ticket:guest})});
 assert.equal((await invalid(req())).status,503);
 const expired=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async()=>({...good(),expires_at:new Date(Date.now()-60000).toISOString()})});
 assert.equal((await expired(req())).status,503);
});
test('existing ZIPPLE guest_menu stays independent of bridge',async()=>{
 const menu={table_label:'Fixture table',menu:[]};let calls=[];
 const run=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async(name,args)=>{calls.push([name,args]);return menu}});
 const response=await run(req({app_id:'ZIPPLE'},'Guest '+guest,origin,'guest_menu'));
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{data:menu});
 assert.deepEqual(calls,[['zp_guest_menu',{p_guest_hash:hash(guest)}]]);
});
