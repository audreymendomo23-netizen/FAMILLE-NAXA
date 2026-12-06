import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const bundle=JSON.parse(readFileSync(new URL('./edge-candidates.json',import.meta.url),'utf8'));
const dir=mkdtempSync(join(tmpdir(),'control-reset-'));
const file=bundle.provision.files.find(f=>f.name==='client-access-reset.mjs');
writeFileSync(join(dir,file.name),file.content);
const {resetClientAccess,resetApplications}=await import(pathToFileURL(join(dir,file.name)).href);
const actor='10000000-0000-4000-8000-000000000001',session='20000000-0000-4000-8000-000000000001',uid='30000000-0000-4000-8000-000000000001',event='40000000-0000-4000-8000-000000000001',generation='50000000-0000-4000-8000-000000000001';
const login='gr-'+event.replaceAll('-','').slice(0,20),email='grillad-'+'a'.repeat(48)+'@accounts.grillad.invalid';
const body={app:'grillad',request_id:generation,login_id:login,reason:'Verified client request fixture',identity_verified:true,customer_consent:true};
const secret='FixtureOnly-123456789!',url='https://fixture.invalid';
function fixture(failProof=false){
 const calls=[];let meta={grillad_internal:true,grillad_username:login,control_client_request:event,must_change_password:true},updated=false;
 const cfg={body,actor,session,url,anon:'public-fixture',service:'service-fixture',temporaryPassword:()=>secret,
 rpc:async(name,args,token,key)=>{assert.equal(token,'service-fixture');assert.equal(key,token);calls.push([name,args]);if(name.endsWith('_reserve'))return {user_id:uid,provision_id:event,login_id:login,email};if(name.endsWith('_finish'))return true;throw Error('unexpected')},
 request:async(path,data,token,key,method='POST')=>{
 calls.push([path,method]);
 if(path.startsWith('/auth/v1/admin/users/')){assert.equal(token,'service-fixture');assert.equal(key,token);if(method==='GET')return {id:uid,email,app_metadata:meta};assert.equal(method,'PUT');assert.equal(data.password,secret);meta=data.app_metadata;updated=true;return {id:uid,app_metadata:meta}}
 if(path.startsWith('/auth/v1/token')){assert.equal(token,'public-fixture');assert.equal(key,token);assert.equal(data.password,secret);assert.equal(updated,true);if(failProof)throw Error('INVALID_PROOF');return {access_token:'fixture-token',user:{id:uid,app_metadata:meta}}}
 throw Error('unexpected')},
 fetcher:async(path,init)=>{calls.push(['logout']);assert.equal(path,url+'/auth/v1/logout?scope=global');assert.equal(init.headers.authorization,'Bearer fixture-token');return {ok:true}}};
 return {cfg,calls};
}
test('only qualified app is enabled; denied identity checks cannot call provider',async()=>{assert.deepEqual(resetApplications,['grillad']);for(const change of [{app:'bootik'},{identity_verified:false},{customer_consent:false}]){let f=fixture();await assert.rejects(resetClientAccess({...f.cfg,body:{...body,...change}}));assert.equal(f.calls.length,0)}});
test('receipt only after reserve, admin update, password sign-in and global logout',async()=>{let f=fixture();const r=await resetClientAccess(f.cfg);assert.equal(r.login_id,login);assert.equal(r.temporary_password,secret);assert.equal(r.require_password_change,true);assert.equal(f.calls.at(-2)[0],'logout');assert.equal(f.calls.at(-1)[1].p_success,true)});
test('proof failure records review, never returns password or repeats mutation',async()=>{let f=fixture(true);await assert.rejects(resetClientAccess(f.cfg));assert.equal(f.calls.at(-1)[1].p_success,false);assert.equal(f.calls.filter(x=>x[1]==='PUT').length,1);assert.equal(f.calls.filter(x=>x[0]==='logout').length,0)});
test.after(()=>rmSync(dir,{recursive:true,force:true}));

test('GrillaD server accepts the eight-character personal password policy before credential verification',async()=>{
 const rotation=bundle.grillad.files.find(f=>f.name==='first-use.mjs');
 writeFileSync(join(dir,rotation.name),rotation.content);
 const {rotateFirstUse}=await import(pathToFileURL(join(dir,rotation.name)).href);
 let calls=0;
 const provider={rateLimit:async()=>{calls++;return true},verify:async()=>null};
 const valid={phone:login,password:secret,new_password:'Naxa2027'};
 assert.equal((await rotateFirstUse(valid,provider)).status,401);
 assert.equal(calls,1);
 for(const v of ['Naxa202','naxa2027','NAXA2027','NaxaTest'])assert.equal((await rotateFirstUse({...valid,new_password:v},provider)).status,400,v);
 assert.equal(calls,1);
});
