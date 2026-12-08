// Isolated acceptance using actual local GoTrue, private PostgreSQL functions and common V2 orchestration.
// Never run against hosted Supabase. No credentials printed.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createActivationV2} from './activation-v2.mjs';
import {createLoyableNativeRotation} from './loyable-native-rotation.mjs';
const base=process.env.API_URL,db=process.env.DB_URL,anon=process.env.ANON_KEY,service=process.env.SERVICE_ROLE_KEY;
assert.equal(base,'http://127.0.0.1:54321');
assert.match(db??'',/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
assert.ok(anon&&service&&anon!==service);
const q=x=>"'"+String(x).replaceAll("'","''")+"'";
const sql=statement=>execFileSync('psql',[db,'-X','-qAt','-v','ON_ERROR_STOP=1'],{input:statement,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
const fn=(name,args)=>sql('select naxa_control_private.'+name+'('+args.map(q).join(',')+');');
async function call(path,{method='GET',key=service,token=key,body}={}){
 const r=await fetch(base+path,{method,headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
 assert.ok(r.ok,'Local Auth HTTP '+r.status+' '+path.split('?')[0]);
 return r.status===204?null:r.json();
}
const account=randomUUID(),org=randomUUID(),actor=randomUUID(),alias='ly-'+account+'@example.invalid',legacy='LY-'+account.replaceAll('-','').slice(0,12).toUpperCase(),temporary='Unused!'+randomBytes(24).toString('hex'),password='Fixture!'+randomBytes(18).toString('hex');
const user=await call('/auth/v1/admin/users',{method:'POST',body:{email:alias,password:temporary,email_confirm:true,app_metadata:{fixture:true}}});
assert.match(user.id,/^[a-f0-9-]{36}$/);
sql("insert into public.ly_auth_orgs(id,name) values ("+q(org)+",'Fixture'); insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code) values ("+[account,user.id,legacy,alias,org,'Fixture','owner'].map(q).join(',')+");");
const initial=fn('ly_v2_allocate',[account,'LY-FIXTURE']);assert.equal(initial,'LY-FIXTURE');
const store={
 async issue({pending,digest}){return {ok:fn('ly_v2_issue',[pending.account_id,pending.identifier,digest])==='t'}},
 async exchange({identifier,codeDigest,ticketDigest}){return {ok:fn('ly_v2_exchange',[identifier,codeDigest,ticketDigest])==='t'}},
 async reserve({ticketDigest,identifier}){const raw=fn('ly_v2_reserve',[ticketDigest,identifier]);return raw?JSON.parse(raw):null},
 async rotationContext(operation,accountId){const raw=fn('ly_v2_rotation_context',[operation,accountId]);return raw?JSON.parse(raw):null},
 async finish({reserved}){return fn('ly_v2_finish',[reserved.operation])==='t'},
 async uncertain({reserved}){return fn('ly_v2_review',[reserved.operation])==='t'}
};
const passwordAllowed=async p=>p===password;
const rotation=createLoyableNativeRotation({store,url:'https://fixture.invalid',anon,service,passwordAllowed,fetcher:(u,opts)=>{const target=new URL(u);assert.equal(target.origin,'https://fixture.invalid');return fetch(base+target.pathname+target.search,opts)}});
// Fixture-only issuer and rate context: actual staff authorization and public gateway remain separate release gates.
const engine={...rotation,passwordAllowed,authorizeIssue:async(a,r)=>a===actor&&r===account?{account_id:account,identifier:initial}:null,allowAttempt:async c=>c==='fixture'};
const activation=createActivationV2({store,adapters:{loyable:engine},key:randomBytes(32)});
assert.equal((await activation.issue({app:'loyable',actor:org,request:account})).ok,false);
const issued=await activation.issue({app:'loyable',actor,request:account});
assert.equal(issued.ok,true);assert.match(issued.code,/^[0-9]{6}$/);
const started=await activation.begin({app:'loyable',identifier:initial,code:issued.code,rateContext:'fixture'});
assert.equal(started.ok,true);assert.match(started.ticket,/^[a-f0-9]{64}$/);
assert.equal((await activation.begin({app:'loyable',identifier:initial,code:issued.code,rateContext:'fixture'})).ok,false);
assert.equal((await activation.complete({app:'loyable',ticket:started.ticket,fields:{identifier:'LY-PERSONAL',password,confirmation:password,old_password:temporary}})).ok,false);
const done=await activation.complete({app:'loyable',ticket:started.ticket,fields:{identifier:'LY-PERSONAL',password,confirmation:password}});
assert.equal(done.ok,true,'Real provider rotation must finish');
assert.equal(fn('ly_v2_resolve',['LY-PERSONAL']),account);assert.equal(fn('ly_v2_resolve',[initial]),'');
assert.equal(sql('select count(*) from auth.sessions where user_id='+q(user.id)),'0');
assert.equal(sql('select password_change_required from public.ly_auth_accounts where id='+q(account)),'f');
assert.equal(sql('select login_id from public.ly_auth_accounts where id='+q(account)),legacy);
const stale=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:anon,'content-type':'application/json'},body:JSON.stringify({email:alias,password:temporary})});
assert.equal(stale.ok,false,'Old secret must fail');
const fresh=await call('/auth/v1/token?grant_type=password',{method:'POST',key:anon,body:{email:alias,password}});
assert.equal(fresh.user.id,user.id);
await call('/auth/v1/logout?scope=global',{method:'POST',key:anon,token:fresh.access_token});
assert.equal((await activation.complete({app:'loyable',ticket:started.ticket,fields:{identifier:'LY-PERSONAL',password,confirmation:password}})).ok,false);
console.log('LOYABLE_V2_REAL_PROVIDER_ROTATION_PASS');
