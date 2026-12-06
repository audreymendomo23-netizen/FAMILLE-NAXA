import {execFileSync} from 'node:child_process';
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const read=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const baseline=read('./grillad-v22-hosted-reference.json');
const candidate=read('./grillad-v22-readable-login-candidate.json');
assert.equal(candidate.base_ezbr_sha256,baseline.ezbr_sha256);
assert.equal(candidate.verify_jwt,baseline.verify_jwt);
for(const name of ['first-use.mjs','naxa-payment-sms.ts'])assert.equal(candidate.files.find(f=>f.name===name).content,baseline.files.find(f=>f.name===name).content);
const dir=mkdtempSync(join(tmpdir(),'grillad-iam-fixture-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
for(const f of candidate.files)writeFileSync(join(dir,f.name),f.content);
const {handle}=await import(pathToFileURL(join(dir,'handler.mjs')).href);
const {readableLogin,resolveReadableLogin}=await import(pathToFileURL(join(dir,'readable-login.mjs')).href);
const requestId='01234567-89ab-cdef-abcd-0123456789ab';
const native='gr-'+requestId.replaceAll('-','').slice(0,20);
const userId='10000000-0000-4000-8000-000000000001';
const sessionId='10000000-0000-4000-8000-000000000002';
const installation='10000000-0000-4000-8000-000000000003';
const sha=s=>createHash('sha256').update(s).digest('hex');
const email='grillad-'+sha('grillad:internal:'+native).slice(0,48)+'@accounts.grillad.invalid';
const old='Fixture-old-1234',next='Grillad8';
const alias='GR-MENDOMO-2';
const origin='https://grillad.example.test';
const env={url:'https://fixture.example.test',key:'fixture-public',service:'fixture-service',origins:[origin],firstUseEnabled:true,readableLoginEnabled:true};
const authToken='e30.'+Buffer.from(JSON.stringify({session_id:sessionId,sub:userId})).toString('base64url')+'.fixture';
function fixture(options={}){
 const calls=[];
 let password=options.pending?old:next,attempt=null,completed=false;
 let meta={grillad_internal:true,grillad_username:native,control_client_request:requestId,grillad_central_phone_hash:'a'.repeat(64),must_change_password:!!options.pending};
 const user=()=>({id:userId,email:options.badIdentity?'wrong@example.test':email,email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,app_metadata:meta});
 const resp=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
 async function fetcher(url,init){
  const u=new URL(url),path=u.pathname,b=init.body?JSON.parse(init.body):{};
  calls.push({path,b,headers:init.headers,method:init.method});
  if(path.endsWith('/naxa_control_resolve_client_login_alias')){
   assert.equal(init.headers.apikey,env.service);assert.equal(init.headers.Authorization,'Bearer '+env.service);
   assert.equal(b.p_app,'grillad');if(options.outage)return resp({},503);
   if(options.invalidResult)return resp('NS-MENDOMO');
   if(process.env.GRILLAD_ALIAS_POSTGRES==='1'){
    assert.match(b.p_login,/^GR-[A-Z]+(?:-[A-Z]+)*(?:-[0-9]+)?$/);
    // Static namespace; psql's literal quoting, no shell, disposable loopback database only.
    const input="set role service_role;\nselect coalesce(public.naxa_control_resolve_client_login_alias('grillad', :'login'),'');\n";
    const nativeLogin=execFileSync('psql',['-XqAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p','5432','-U','postgres','-d','grillad_alias_ci','-v','login='+b.p_login],{input,encoding:'utf8'}).trim();
    return resp(nativeLogin||null);
   }
   return resp(b.p_login===alias?native:null);
  }
  if(path.endsWith('/grillad_auth_begin'))return resp(!options.locked);
  if(path==='/auth/v1/token'){
   if(u.searchParams.get('grant_type')!=='refresh_token'&&(b.email!==email||b.password!==password))return resp({},400);
   return resp({access_token:authToken,refresh_token:'fixture-refresh',user:user()});
  }
  if(path==='/auth/v1/logout')return resp({},options.logoutFailure?503:200);
  if(path.endsWith('/grillad_auth_finish'))return resp(!options.grantDenied);
  if(path.endsWith('/grillad_workspace')){if(options.workspaceThrows)throw Error('fixture outage');return resp(options.noWorkspace?[]:[{org:'fixture-org',site:'fixture-site',role:'owner'}])}
  if(path.endsWith('/grillad_renewal_workspace'))return resp([]);
  if(path.endsWith('/grillad_first_use_context'))return resp({state:completed?'complete':attempt?'rotating':'pending',attempt});
  if(path.endsWith('/grillad_first_use_begin_generation')){assert.equal(b.p_user,userId);assert.equal(b.p_request,requestId);attempt=b.p_attempt;return resp(true)}
  if(path.endsWith('/grillad_first_use_finish')){assert.equal(b.p_attempt,attempt);completed=true;return resp(true)}
  if(path==='/auth/v1/admin/users/'+userId){assert.equal(init.headers.apikey,env.service);password=b.password;meta=b.app_metadata;return resp({})}
  throw Error('unexpected upstream '+path);
 }
 async function run(body,overrides={},requestOrigin=origin){
  const r=await handle(new Request(env.url,{method:'POST',headers:{origin:requestOrigin,'content-type':'application/json'},body:JSON.stringify(body)}),{...env,...overrides},fetcher);
  return {status:r.status,body:await r.json()};
 }
 return {run,calls};
}
const login=phone=>({action:'login',phone,password:next,installation,platform:'web'});
const first=phone=>({action:'first_use',phone,password:old,new_password:next});
const find=(f,s)=>f.calls.find(c=>c.path.endsWith(s));
const count=(f,s)=>f.calls.filter(c=>c.path.endsWith(s)).length;
test('known alias and historical login share canonical limiter and Auth identity',async()=>{
 const a=fixture(),b=fixture();assert.equal((await a.run(login(' gr-mendomo-2 '))).status,200);assert.equal((await b.run(login(native))).status,200);
 assert.equal(find(a,'/grillad_auth_begin').b.p_hash,find(b,'/grillad_auth_begin').b.p_hash);
 assert.equal(find(a,'/auth/v1/token').b.email,email);assert.equal(count(b,'/naxa_control_resolve_client_login_alias'),0);
});
test('first-use rotation through alias keeps verified native identity and closes temporary sessions',async()=>{
 const f=fixture({pending:true});assert.deepEqual(await f.run(first(alias)),{status:200,body:{result:{state:'complete'}}});
 assert.equal(count(f,'/auth/v1/logout'),2);assert.equal(count(f,'/auth/v1/admin/users/'+userId),1);assert.equal(count(f,'/grillad_first_use_finish'),1);
 assert.equal(find(f,'/grillad_auth_begin').b.p_hash,sha('grillad:internal:'+native));
 assert.equal((await f.run(login(native))).status,200);
});
test('unknown alias is denied without Auth provider call',async()=>{
 const f=fixture();assert.deepEqual(await f.run(login('GR-INCONNU')),{status:401,body:{error:'INVALID_CREDENTIALS'}});assert.equal(count(f,'/auth/v1/token'),0);assert.equal(count(f,'/grillad_auth_begin'),1);
});
test('unknown and known aliases have same invalid request behavior before lookup',async()=>{
 for(const phone of [alias,'GR-INCONNU']){
  const f=fixture();assert.equal((await f.run({...login(phone),password:''})).status,400);
  assert.equal((await f.run({...first(phone),new_password:'weak'})).status,400);
  assert.equal((await f.run({...login(phone),request:requestId,invite:'fixture'})).status,400);
  assert.equal(f.calls.length,0);
 }
});
test('recovery is uniform and does not call Auth provider',async()=>{
 const a=fixture(),b=fixture();assert.deepEqual(await a.run({action:'recovery',phone:alias}),await b.run({action:'recovery',phone:'GR-INCONNU'}));assert.equal(count(a,'/auth/v1/token')+count(b,'/auth/v1/token'),0);
});
test('locked canonical limiter denies both alias and historical login',async()=>{
 for(const phone of [alias,native,'GR-INCONNU']){const f=fixture({locked:true});assert.equal((await f.run(login(phone))).status,429);assert.equal(count(f,'/auth/v1/token'),0)}
});
test('disabled flag does not consult registry; legacy login remains valid',async()=>{
 const f=fixture();assert.equal((await f.run(login(alias),{readableLoginEnabled:false})).status,400);assert.equal((await f.run(login(native),{readableLoginEnabled:false})).status,200);assert.equal(count(f,'/naxa_control_resolve_client_login_alias'),0)
});
test('first-use kill switch precedes alias lookup',async()=>{
 const f=fixture({pending:true});assert.equal((await f.run(first(alias),{firstUseEnabled:false})).status,503);assert.equal(f.calls.length,0);
});
test('registry outage and invalid result fail closed',async()=>{
 for(const options of [{outage:true},{invalidResult:true}]){const f=fixture(options);assert.equal((await f.run(login(alias))).status,503);assert.equal(count(f,'/auth/v1/token'),0)}
});
test('native identity mismatch cannot create workspace',async()=>{
 const f=fixture({badIdentity:true});assert.equal((await f.run(login(alias))).status,403);assert.equal(count(f,'/grillad_workspace'),0)
});
test('foreign origin rejected before any registry or Auth access',async()=>{
 const f=fixture();assert.equal((await f.run(login(alias),{},'https://foreign.example.test')).status,403);assert.equal(f.calls.length,0)
});
test('only GrillaD approved human-readable names classified, no legacy or cross-app lookup',async()=>{
 for(const v of [native,'+237600000000','NS-MENDOMO','GR-MENDOMO-01','GR-A'])assert.equal(readableLogin(v),null);
 assert.equal(readableLogin(' gr-mendomo-2 '),alias);
 assert.equal((await resolveReadableLogin(alias,false,()=>{throw Error('must not call')})).kind,'legacy')
});

test('denied provisional login and wrong identity close only minted session',async()=>{
 for(const [options,password] of [[{pending:true},old],[{badIdentity:true},next]]){
  const f=fixture(options);const r=await f.run({...login(alias),password});assert.equal(r.status,403);assert.equal(count(f,'/auth/v1/logout'),1);assert.equal(find(f,'/auth/v1/logout').headers.Authorization,'Bearer '+authToken);assert.equal('access' in r.body,false);
 }
});
test('denied grant, empty workspace and upstream exception close only minted session',async()=>{
 for(const [options,status] of [[{grantDenied:true},403],[{noWorkspace:true},403],[{workspaceThrows:true},503]]){
  const f=fixture(options);assert.equal((await f.run(login(alias))).status,status);assert.equal(count(f,'/auth/v1/logout'),1);
 }
});
test('logout failure fails closed and successful login retains session',async()=>{
 const f=fixture({grantDenied:true,logoutFailure:true});assert.deepEqual(await f.run(login(alias)),{status:503,body:{error:'SERVICE_UNAVAILABLE'}});assert.equal(count(f,'/auth/v1/logout'),1);
 const ok=fixture();assert.equal((await ok.run(login(alias))).status,200);assert.equal(count(ok,'/auth/v1/logout'),0)
});
test('refresh denial closes rotated session, successful refresh retains it',async()=>{
 const input={action:'refresh',refresh:'fixture-refresh'};
 for(const [opts,status,calls] of [[{noWorkspace:true},403,1],[{workspaceThrows:true},503,1],[{noWorkspace:true,logoutFailure:true},503,1],[{},200,0]]){
  const f=fixture(opts);assert.equal((await f.run(input)).status,status);assert.equal(count(f,'/auth/v1/logout'),calls);
 }
});

test('wrong password or denied lookup without minted token never logs out another session',async()=>{
 const f=fixture();assert.equal((await f.run({...login(alias),password:'IncorrectFixture'})).status,401);assert.equal(count(f,'/auth/v1/logout'),0);
 const unknown=fixture();assert.equal((await unknown.run(login('GR-INCONNU'))).status,401);assert.equal(count(unknown,'/auth/v1/logout'),0)
});
