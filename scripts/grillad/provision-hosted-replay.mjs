// Administrative LOCAL tool. Adapted from JOBLY disposable Auth and GRILLAD local real Auth.
// No dependencies, Node 22+, Windows DPAPI. Never use in CI or in a browser.
import {randomBytes,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {mkdirSync,writeFileSync,readFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const REF='idupfjbkwjcavyisxteo';
const URL='https://'+REF+'.supabase.co';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE=/^\+[1-9][0-9]{7,14}$/;
const ROLES=['OWNER','SELLER'];
const check=(ok,code)=>{if(!ok)throw Error(code)};
const norm=p=>String(p??'').replace(/^\+/,'');
function keyHeaders(key,admin){
  const modern=admin?'sb_secret_':'sb_publishable_';
  if(key.startsWith(modern)&&/^[A-Za-z0-9_-]+$/.test(key))return {apikey:key};
  if(key.startsWith('eyJ')){
    let p;try{p=JSON.parse(Buffer.from(key.split('.')[1],'base64url'))}catch{throw Error('KEY_FORMAT')}
    check(p.ref===REF&&p.role===(admin?'service_role':'anon'),'KEY_PROJECT_OR_ROLE');
    return {apikey:key,Authorization:'Bearer '+key};
  }
  throw Error('KEY_TYPE');
}
function api(headers,transport=fetch){
  return async(path,method='GET',body,token)=>{
    check(/^\/auth\/v1\//.test(path),'PATH_REFUSED');
    let r;try{r=await transport(URL+path,{method,headers:{...headers,Accept:'application/json','Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(20000)})}catch{throw Error('NETWORK_OR_TIMEOUT')}
    check(r.ok,'HTTP_'+r.status);
    if(r.status===204||path.startsWith('/auth/v1/logout'))return null;
    try{return await r.json()}catch{throw Error('INVALID_JSON')}
  };
}
async function preflight(admin,client,phones){
  check(phones.length===2&&phones.every(p=>PHONE.test(p))&&phones[0]!==phones[1],'INVALID_TEST_PHONES');
  // All pages, not just first; no user details printed or persisted.
  let ended=false;
  for(let page=1;page<=100;page++){
    const x=await admin('/auth/v1/admin/users?page='+page+'&per_page=100');
    check(Array.isArray(x?.users),'ADMIN_RESPONSE_INVALID');
    check(!x.users.some(u=>phones.some(p=>norm(p)===norm(u.phone))),'EXISTING_PHONE_NO_CHANGE');
    check(!x.users.some(u=>u.app_metadata?.grillad_replay===true),'EXISTING_REPLAY_NO_CHANGE');
    if(x.users.length<100){ended=true;break}
  }
  check(ended,'PAGINATION_LIMIT');
  const s=await client('/auth/v1/settings');
  check(s&&typeof s==='object','PUBLIC_RESPONSE_INVALID');
  check(s.external?.phone!==false,'PHONE_PROVIDER_DISABLED');
}
function matches(u,a,run){
  return !!u&&UUID.test(u.id)&&u.id===a.id&&norm(u.phone)===norm(a.phone)&&!!u.phone_confirmed_at&&u.app_metadata?.grillad_replay===true&&u.app_metadata?.replay_role===a.role&&u.app_metadata?.grillad_replay_run===run;
}
async function createVerified(admin,client,a,run,save){
  // Never retry POST or update/delete an existing user.
  a.state='POST_PENDING';save();
  const result=await admin('/auth/v1/admin/users','POST',{phone:a.phone,password:a.password,phone_confirm:true,app_metadata:{grillad_replay:true,replay_role:a.role,grillad_replay_run:run}});
  const u=result?.user??result;
  check(UUID.test(u?.id??''),'CREATE_ID_MISSING');
  a.id=u.id;a.state='CREATED_UNVERIFIED';save();
  check(matches(u,a,run),'CREATE_IDENTITY_MISMATCH');
  const found=await admin('/auth/v1/admin/users/'+a.id);
  check(matches(found?.user??found,a,run),'READBACK_MISMATCH');
  const session=await client('/auth/v1/token?grant_type=password','POST',{phone:a.phone,password:a.password});
  check(typeof session?.access_token==='string'&&session.access_token.length>0,'PASSWORD_GRANT_MISSING');
  try{check(session.user?.id===a.id,'LOGIN_IDENTITY_MISMATCH')}
  finally{await client('/auth/v1/logout?scope=local','POST',undefined,session.access_token)}
  a.state='VERIFIED';save();
}
function windowsPS(script,input){
  const p=spawnSync('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{input,encoding:'utf8',windowsHide:true,timeout:20000,maxBuffer:1024*1024});
  check(p.status===0&&!p.error,'WINDOWS_SECURE_STORAGE_FAILED');
  return p.stdout.trim();
}
function encrypt(password){
  const x=windowsPS("$ErrorActionPreference='Stop'; $p=[Console]::In.ReadToEnd(); ConvertFrom-SecureString (ConvertTo-SecureString $p -AsPlainText -Force)",password);
  check(/^[0-9a-f]+$/i.test(x)&&x.length>64,'DPAPI_OUTPUT_INVALID');return x;
}
function storeRoot(){
  check(process.platform==='win32'&&process.env.LOCALAPPDATA,'WINDOWS_REQUIRED');
  check(!process.env.CI&&!process.env.GITHUB_ACTIONS,'LOCAL_ONLY');
  return join(process.env.LOCALAPPDATA,'GRILLAD-Replay');
}
function copyPassword(run,role){
  check(UUID.test(run??'')&&ROLES.includes(role),'COPY_ARGUMENTS');
  const m=JSON.parse(readFileSync(join(storeRoot(),run,'manifest.json'),'utf8'));
  check(m.project===REF&&m.run===run,'MANIFEST_SCOPE');
  const a=m.accounts.find(x=>x.role===role);
  check(a?.state==='VERIFIED'&&/^[0-9a-f]+$/i.test(a.password_dpapi),'ACCOUNT_NOT_VERIFIED');
  windowsPS("$ErrorActionPreference='Stop'; $s=ConvertTo-SecureString ([Console]::In.ReadToEnd()); Set-Clipboard -Value ([System.Net.NetworkCredential]::new('', $s).Password)",a.password_dpapi);
  console.log('Mot de passe '+role+' copie dans le presse-papiers Windows. Collez dans le secret GitHub dedie puis videz le presse-papiers.');
}
async function main(){
  const root=storeRoot();
  if(process.argv[2]==='--copy-password'){copyPassword(process.argv[3],process.argv[4]);return}
  check(process.argv.length===2&&process.stdin.isTTY&&process.stdout.isTTY,'INTERACTIVE_TERMINAL_REQUIRED');
  let muted=false;
  const out=new Writable({write(c,e,cb){if(!muted)process.stdout.write(c);cb()}});
  const rl=createInterface({input:process.stdin,output:out,terminal:true,historySize:0});
  async function ask(prompt,hidden=false){
    if(!hidden)return (await rl.question(prompt)).trim();
    process.stdout.write(prompt);muted=true;
    try{return (await rl.question('')).trim()}
    finally{muted=false;process.stdout.write('\n')}
  }
  let run='',stage='KEYS';
  try{
    console.log('GRILLAD / FAMILLE-NAXA / Auth Admin local');
    const adminKey=await ask('Cle sb_secret ou service_role FAMILLE-NAXA (masquee) : ',true);
    const publicKey=await ask('Cle sb_publishable ou anon FAMILLE-NAXA (masquee) : ',true);
    const admin=api(keyHeaders(adminKey,true)),client=api(keyHeaders(publicKey,false));
    stage='PHONES';
    const phones=[await ask('Telephone de TEST promoteur (+237...) : '),await ask('Telephone de TEST vendeur (+237...) : ')];
    check((await ask('Confirmez deux numeros de test sous votre controle (tapez GRILLAD) : '))==='GRILLAD','CANCELLED');
    stage='PREFLIGHT';await preflight(admin,client,phones);
    console.log('PASS ADMIN / PROJET / ABSENCE COLLISION');
    stage='MANIFEST';
    run=randomUUID();mkdirSync(root,{recursive:true});const dir=join(root,run);mkdirSync(dir);
    const accounts=ROLES.map((role,i)=>{const password=randomBytes(32).toString('base64url')+'Aa9!';return {role,phone:phones[i],password,password_dpapi:encrypt(password),id:null,state:'NOT_CREATED'}});
    const manifest=join(dir,'manifest.json');
    const save=()=>{const temp=join(dir,'manifest.tmp');writeFileSync(temp,JSON.stringify({project:REF,run,accounts:accounts.map(({password,...a})=>a)},null,2),{mode:0o600,flag:'wx'});renameSync(temp,manifest)};
    save();
    console.log('RUN ID : '+run);
    for(const a of accounts){stage=a.role;await createVerified(admin,client,a,run,save);console.log(a.role+' : VERIFIE ; UUID : '+a.id)}
    console.log('AUTH PROVISIONING : PASS (2/2). Affectations metier et recette hebergee encore a effectuer.');
    console.log('RUN ID : '+run+' ; manifeste local DPAPI : '+manifest);
    console.log('Ne pas relancer. Transmettre uniquement le RUN ID et les deux UUID.');
  }catch(e){
    // Only controlled error labels; never dump a response, key, password or JWT.
    const reason=/^[A-Z0-9_]+$/.test(e?.message??'')?e.message:'UNEXPECTED_FAILURE';
    console.error('ECHEC : '+stage+' / '+reason);
    if(run)console.error('RUN ID : '+run+' ; arret sans suppression ni nouvelle tentative. Faire verifier la base avant toute relance.');
    process.exitCode=1;
  }finally{rl.close()}
}
async function selfTest(){
  // Pure mocked HTTP contract: no network and no real secrets.
  const fake='sb_secret_FAKE';
  assert.deepEqual(keyHeaders(fake,true),{apikey:fake});
  assert.throws(()=>keyHeaders('sb_publishable_FAKE',true),/KEY_TYPE/);
  const jwt='eyJ0.'+Buffer.from(JSON.stringify({ref:REF,role:'service_role'})).toString('base64url')+'.fake';
  assert.equal(keyHeaders(jwt,true).Authorization,'Bearer '+jwt);
  assert.throws(()=>keyHeaders(jwt,false),/KEY_PROJECT_OR_ROLE/);
  const bad='eyJ0.'+Buffer.from(JSON.stringify({ref:'other',role:'service_role'})).toString('base64url')+'.fake';
  assert.throws(()=>keyHeaders(bad,true),/KEY_PROJECT_OR_ROLE/);
  let calls=0;const admin=async()=>{calls++;return {users:[]}},client=async()=>({external:{phone:true}});
  const phones=['+237600000001','+237600000002'];
  await preflight(admin,client,phones);assert.equal(calls,1);
  await assert.rejects(preflight(async()=>({users:[{phone:phones[0].slice(1)}]}),client,phones),/EXISTING_PHONE/);
  await assert.rejects(preflight(async()=>({users:[{app_metadata:{grillad_replay:true}}]}),client,phones),/EXISTING_REPLAY/);
  await assert.rejects(preflight(admin,async()=>({external:{phone:false}}),phones),/PHONE_PROVIDER_DISABLED/);
  await assert.rejects(preflight(admin,client,[phones[0],phones[0]]),/INVALID_TEST_PHONES/);
  const run=randomUUID(),id=randomUUID(),a={role:'OWNER',phone:phones[0],password:'fake-not-a-real-password'};
  const user={id,phone:phones[0].slice(1),phone_confirmed_at:'now',app_metadata:{grillad_replay:true,replay_role:'OWNER',grillad_replay_run:run}};
  const stages=[];let logout=false;
  await createVerified(async(path,method,body)=>{if(method==='POST')assert.equal(body.app_metadata.grillad_replay_run,run);return user},async(path)=>{if(path.includes('logout')){logout=true;return null}return {access_token:'fake-token',user:{id}}},a,run,()=>stages.push(a.state));
  assert.deepEqual(stages,['POST_PENDING','CREATED_UNVERIFIED','VERIFIED']);assert.ok(logout);
  const b={...a,id:null};let posted=0;
  await assert.rejects(createVerified(async()=>{posted++;throw Error('NETWORK_OR_TIMEOUT')},client,b,run,()=>{}),/NETWORK_OR_TIMEOUT/);assert.equal(posted,1);assert.equal(b.state,'POST_PENDING');
  await assert.rejects(api({apikey:fake},async(url,opts)=>{assert.ok(url.startsWith(URL));assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,undefined);return {ok:false,status:401}})('/auth/v1/admin/users'),/HTTP_401/);
  console.log('PASS: offline key, project, collision, phone provider, create/readback/grant/logout, uncertain POST and HTTP guards');
}
// Retired telephone-based hosted provisioning. Preserve historical offline contract only.
if(process.argv[2]==='--self-test')await selfTest();else{console.error('RETIRED_PHONE_REPLAY_PROVISIONING: use authorized My NAXA central test-account provisioning; no remote mutation performed.');process.exitCode=1;}
