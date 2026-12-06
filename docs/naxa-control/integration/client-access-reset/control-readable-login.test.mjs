import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const bundle=JSON.parse(readFileSync(new URL('./control-readable-login-candidate.json',import.meta.url),'utf8'));
const dir=mkdtempSync(join(tmpdir(),'control-readable-login-'));
for(const f of bundle.files)writeFileSync(join(dir,f.name),f.content);
const {createClientProvisionHandler}=await import(pathToFileURL(join(dir,'handler.mjs')).href);
const actor='10000000-0000-4000-8000-000000000001',session='20000000-0000-4000-8000-000000000001';
const url='https://fixture.invalid',anon='fixture-anon',service='fixture-service';
const jwt='fixture.'+Buffer.from(JSON.stringify({sub:actor,session_id:session,aal:'aal2'})).toString('base64url')+'.fixture';
const input={action:'assign_readable_login',app:'grillad',native_login:'gr-0123456789abcdef0123',verified_family_name:'Méndomo',identity_verified:true,customer_consent:true};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
function fixture({apps=['grillad','naxa-services'],enabled=[],alias=true,role='administrator',result='GR-MENDOMO',validUser=true}={}){
 const calls=[];
 const fetcher=async(u,init)=>{
  const p=new URL(u).pathname,body=init.body?JSON.parse(init.body):undefined;calls.push({p,body,headers:init.headers});
  if(p==='/auth/v1/user')return json({id:actor,app_metadata:{app_code:validUser?'naxa-control':'other'}});
  if(p.endsWith('/naxa_control_dashboard'))return json({role});
  if(p.endsWith('/naxa_control_assign_client_login_alias'))return json(result);
  throw Error('Unexpected fixture route '+p);
 };
 const handler=createClientProvisionHandler({url,anon,service,fetcher,enabledApps:apps,grilladAlias:alias,readableLoginApps:enabled});
 const send=async(body)=>{const r=await handler(new Request(url,{method:'POST',headers:{authorization:'Bearer '+jwt,origin:'https://naxa-control.pages.dev'},body:JSON.stringify(body)}));return {status:r.status,data:await r.json()}};
 return {calls,send,writes:()=>calls.filter(c=>c.p.endsWith('/naxa_control_assign_client_login_alias'))};
}
test('default closed; capabilities exclude aliases; no write',async()=>{
 const f=fixture();
 assert.deepEqual((await f.send({action:'capabilities'})).data.readable_login_applications,[]);
 assert.equal((await f.send(input)).status,503);
 assert.equal(f.writes().length,0);
});
test('verified admin, app enabled, normalized name and exact actor/session forwarded server-only',async()=>{
 const f=fixture({enabled:['grillad']});const r=await f.send(input);
 assert.deepEqual(r,{status:200,data:{ok:true,login_id:'GR-MENDOMO',identity:'readable_alias'}});
 assert.equal(f.writes().length,1);
 assert.deepEqual(f.writes()[0].body,{p_app:'grillad',p_native:input.native_login,p_stem:'MENDOMO',p_actor:actor,p_session:session});
 assert.equal(f.writes()[0].headers.apikey,service);assert.equal(f.writes()[0].headers.authorization,'Bearer '+service);
});
test('NAXA SERVICES mapped to canonical SQL namespace, homonym accepted',async()=>{
 const f=fixture({enabled:['naxa-services'],result:'NS-MENDOMO-2'});
 const r=await f.send({...input,app:'naxa-services',native_login:'NS-0123456789AB'});
 assert.equal(r.status,200);assert.equal(r.data.login_id,'NS-MENDOMO-2');assert.equal(f.writes()[0].body.p_app,'naxa_services');
});
test('input refusals occur before RPC',async()=>{
 const f=fixture({enabled:['grillad']});
 for(const patch of [{identity_verified:false},{customer_consent:false},{verified_family_name:'123'},{native_login:'GR-MENDOMO'},{native_login:'NS-0123456789AB'}])assert.equal((await f.send({...input,...patch})).status,400);
 assert.equal(f.writes().length,0);
});
test('disabled native app, legacy GrillaD mode and unrelated app cannot assign',async()=>{
 for(const opts of [{apps:[],enabled:['grillad']},{alias:false,enabled:['grillad']},{enabled:['zipple']}]){const f=fixture(opts);assert.equal((await f.send(input)).status,503);assert.equal(f.writes().length,0);}
});
test('non-admin and foreign identity cannot assign',async()=>{
 for(const opts of [{role:'finance'},{validUser:false}]){const f=fixture({...opts,enabled:['grillad']});assert.notEqual((await f.send(input)).status,200);assert.equal(f.writes().length,0);}
});
test('SQL refusal or malformed/cross-product result never yields a receipt',async()=>{
 for(const result of [null,'NS-MENDOMO','GR-123','gr-mendomo']){const f=fixture({enabled:['grillad'],result});assert.equal((await f.send(input)).status,409);}
});
test.after(()=>rmSync(dir,{recursive:true,force:true}));
