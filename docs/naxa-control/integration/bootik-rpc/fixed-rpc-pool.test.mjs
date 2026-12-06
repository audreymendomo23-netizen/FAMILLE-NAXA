import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createFixedRpcPool} from './fixed-rpc-pool.mjs';
const catalog=JSON.parse(await readFile(new URL('./native-query-catalog.json',import.meta.url)));
const base='https://idupfjbkwjcavyisxteo.supabase.co';
const service='synthetic-server-key';
const entries=new Map(catalog.queries.map(e=>[e.id,e]));
test('all 113 fixed operations use distinct typed names and no generic SQL route',async()=>{
 assert.equal(catalog.queries.length,113);
 assert.equal(entries.size,113);
 for(const e of catalog.queries){
  let called=0;
  const pool=createFixedRpcPool({role:e.role,catalog,url:base,service,fetcher:async(url,opt)=>{
   called++;
   assert.equal(url,base+'/rest/v1/rpc/bootik_rpc_'+e.id);
   assert.equal(opt.headers.authorization,'Bearer '+service);
   assert.equal(opt.redirect,'error');
   assert.equal(Object.keys(JSON.parse(opt.body)).length,e.types.length);
   assert.equal(Object.hasOwn(JSON.parse(opt.body),'query'),false);
   return Response.json([]);
  }});
  assert.deepEqual(await pool.query(e.q,e.types.map(()=>null)),{rows:[]});
  assert.equal(called,1);
 }
});
test('unknown statements and cross-role statements fail without network',async()=>{
 const pool=createFixedRpcPool({role:'runtime',catalog,url:base,service,fetcher:async()=>assert.fail('unexpected network')});
 await assert.rejects(pool.query('select 1'),/UNKNOWN_OPERATION/);
 const e=catalog.queries.find(e=>e.role==='security');
 await assert.rejects(pool.query(e.q,e.types.map(()=>null)),/UNKNOWN_OPERATION/);
 await assert.rejects(pool.query(entries.get('bk_r008').q,[]),/UNKNOWN_OPERATION/);
});
test('native parameter types and timestamp conversion are preserved',async()=>{
 const e=entries.get('bk_r008');
 const pool=createFixedRpcPool({role:'runtime',catalog,url:base,service,fetcher:async(_url,opt)=>{
  const b=JSON.parse(opt.body);assert.equal(b.p6,'9007199254740993');
  return Response.json([{expires_at:'2026-12-06T18:00:00+00:00',device_session_id:'fixture'}]);
 }});
 const {rows}=await pool.query(e.q,['o','a','u','token',null,'9007199254740993','installation','test']);
 assert.equal(rows[0].expires_at.toISOString(),'2026-12-06T18:00:00.000Z');
});
test('provider errors and malformed RPC payloads fail closed',async()=>{
 const e=entries.get('bk_r007');
 for(const response of [new Response('',{status:403}),Response.json({rows:[]}),Response.json([null])]){
  const pool=createFixedRpcPool({role:'runtime',catalog,url:base,service,fetcher:async()=>response});
  await assert.rejects(pool.query(e.q,['synthetic']),/RPC_(REJECTED|RESPONSE)/);
 }
});
test('coordinated candidate preserves exact native service and other central routes',async()=>{
 const bundle=JSON.parse(await readFile(new URL('./coordinated-edge-candidate.json',import.meta.url)));
 const native=new Map(bundle.native.files.map(f=>[f.name,f.content]));
 const control=new Map(bundle.control.files.map(f=>[f.name,f.content]));
 assert.equal(bundle.nativeBaseVersion,4);assert.equal(bundle.controlBaseVersion,7);
 assert.ok(native.get('index.ts').includes("BOOTIK_RPC_ENABLED')==='true'"));
 assert.ok(native.get('index.ts').includes("fixed-rpc-v1"));
 assert.ok(native.get('index.ts').includes("ROUTE_CLOSED"));
 assert.ok(!native.get('index.ts').includes('BOOTIK_DATABASE_URL'));
 assert.ok(!native.get('index.ts').includes('BOOTIK_FAMILY_PROVISION_TOKEN'));
 assert.ok(control.get('handler.mjs').includes('provisionBootikOwnerRpc({session:c.session_id'));
 assert.ok(control.get('handler.mjs').includes('resetClientAccess'));
 assert.ok(control.get('handler.mjs').includes('zp_stage_owner'));
 assert.ok(control.get('handler.mjs').includes('ns_control_promoter_'));
 assert.ok(!control.get('handler.mjs').includes('await bootik('));
 assert.equal(native.get('fixed-rpc-pool.mjs'),await readFile(new URL('./fixed-rpc-pool.mjs',import.meta.url),'utf8'));
});
