import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const bundle=JSON.parse(readFileSync(new URL('./release-entrypoints.json',import.meta.url),'utf8'));
function load(name,version,env){
 const captured={};
 const ctx={Deno:{env:{get:k=>env[k]},serve:fn=>{captured.fn=fn}},handle:(_req,c)=>{captured.config=c;return c},createClientProvisionHandler:c=>{captured.config=c;return ()=>c}};
 vm.runInNewContext(bundle[name][version].replace(/^import .*\n/,'') ,ctx);
 if(name==='grillad')captured.fn({});
 return JSON.parse(JSON.stringify(captured.config));
}
const core={SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_ANON_KEY:'fixture-anon',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',GRILLAD_ALLOWED_ORIGINS:'https://grillad.pages.dev',BOOTIK_PROVISION_ORIGIN:'https://fixture.invalid',BOOTIK_FAMILY_PROVISION_TOKEN:'fixture-only'};
test('gateway default enables only first use; explicit disable and unknown values close it',()=>{
 const name='grillad';
 const before=load(name,'previous',core),after=load(name,'candidate',core);
 assert.equal(before.firstUseEnabled,false);
 assert.deepEqual(after,{...before,firstUseEnabled:true});
 for(const v of ['false','','invalid','0'])assert.equal(load(name,'candidate',{...core,GRILLAD_FIRST_USE_ENABLED:v}).firstUseEnabled,false);
 assert.equal(load(name,'candidate',{...core,GRILLAD_FIRST_USE_ENABLED:'true'}).firstUseEnabled,true);
 assert.equal(bundle[name].verify_jwt,false);
});
test('My NAXA default enables only alias GrillaD, never another solution',()=>{
 const name='naxa-control-client-provision';
 const before=load(name,'previous',core),after=load(name,'candidate',core);
 assert.deepEqual(before.enabledApps,['naxa-services']);
 assert.deepEqual(after,{...before,enabledApps:['naxa-services','grillad'],grilladAlias:true});
 assert.equal(bundle[name].verify_jwt,true);
});
test('explicit lists, kill switches and legacy service overrides are preserved',()=>{
 const name='naxa-control-client-provision';
 for(const list of ['','bootik,zipple','zipple','grillad,zipple','unknown,grillad']){
  for(const alias of ['false','true','']){
   const env={...core,NAXA_CONTROL_NATIVE_CLIENT_APPS:list,NAXA_CONTROL_GRILLAD_ALIAS:alias};
   assert.deepEqual(load(name,'candidate',env),load(name,'previous',env));
  }
 }
 assert.deepEqual(load(name,'candidate',{...core,NAXA_CONTROL_GRILLAD_ALIAS:'false'}).enabledApps,['naxa-services']);
 assert.deepEqual(load(name,'candidate',{...core,NAXA_CONTROL_NATIVE_CLIENT_APPS:''}).enabledApps,['naxa-services']);
 assert.deepEqual(load(name,'candidate',{...core,NAXA_CONTROL_CLIENT_APPS:''}).enabledApps,['grillad']);
});
