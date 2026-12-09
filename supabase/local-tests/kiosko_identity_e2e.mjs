// CI only: actual SQL registry and gateway, synthetic Auth HTTP server and claims.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {webcrypto,randomUUID} from 'node:crypto';
import {createKioskoIdentityIntegration} from '../functions/kiosko-identity-v2/integration.mjs';
import {createKioskoIdentityHandler} from '../functions/kiosko-identity-v2/http-handler.mjs';
import {createSessionBroker} from '../../apps/web/kiosko/server/session-broker.mjs';
import {createIdentityClient} from '../../apps/web/kiosko/src/identity-client.mjs';
if(process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='kiosko_ci')throw Error('LOCAL_ONLY');
function q(sql){const r=spawnSync('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||'PSQL_FAILED');return r.stdout.trim()}
const lit=v=>v===null?'null':"convert_from(decode('"+Buffer.from(String(v)).toString('hex')+"','hex'),'UTF8')";
function query(role){return async(sql,args)=>{const bound=sql.replace(/\$(\d+)/g,(_,i)=>lit(args[Number(i)-1]));return [{value:JSON.parse(q('set role '+role+";select coalesce(to_jsonb(x.value),'null'::jsonb) from ("+bound+') x;'))}]}}
const actor={id:'91000000-0000-0000-0000-000000000001',session:'97000000-0000-0000-0000-000000000001'};
const app=q("select id from famille_core.applications where code='kiosko'"),org='92000000-0000-0000-0000-000000000001',user=randomUUID(),request=randomUUID(),email='kiosko-'+request.replaceAll('-','')+'@accounts.kiosko.invalid',origin='https://kiosko.example.invalid';
const meta={kiosko_internal:true,must_change_password:true,control_client_request:request,active_app_id:app};
q("update auth.users set raw_app_meta_data=raw_app_meta_data||'{\"naxa_platform_admin\":true}'::jsonb where id="+lit(actor.id)+"::uuid;insert into auth.users(id,email,raw_app_meta_data) values("+lit(user)+"::uuid,"+lit(email)+","+lit(JSON.stringify(meta))+"::jsonb);insert into famille_core.identities(user_id) values("+lit(user)+"::uuid);insert into famille_core.client_app_access(user_id,app_id,status) values("+lit(user)+"::uuid,"+lit(app)+"::uuid,'granted');insert into famille_core.memberships(user_id,organization_id,app_id,status) values("+lit(user)+"::uuid,"+lit(org)+"::uuid,"+lit(app)+"::uuid,'active');insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code) select id,app_id,organization_id,'owner' from famille_core.memberships where user_id="+lit(user)+"::uuid;");
const issuerQuery=query('kiosko_identity_issuer'),activatorQuery=query('kiosko_identity_activator');
await assert.rejects(issuerQuery("select kiosko_private.identity_login_context($1::text) as value",['KS-E2E']),/permission denied/);
await assert.rejects(activatorQuery("select kiosko_private.identity_register($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::text) as value",[actor.id,actor.session,request,user,org,'E2E']),/permission denied/);
assert.throws(()=>q('set role kiosko_identity_activator;select * from kiosko_private.identity_activation'),/permission denied/);
let password=null,session=null,access=null,cookie=null;
const readUser=()=>({id:user,email,email_confirmed_at:'fixture',app_metadata:JSON.parse(q('select raw_app_meta_data from auth.users where id='+lit(user)+'::uuid'))});
const authFetch=async(url,o)=>{
 const u=new URL(url),body=o.body?JSON.parse(o.body):null;
 if(u.pathname.includes('/admin/users/')){assert.equal(o.headers.apikey,'server-fixture');if(o.method==='PUT'){password=body.password;q('update auth.users set raw_app_meta_data='+lit(JSON.stringify(body.app_metadata))+'::jsonb where id='+lit(user)+'::uuid')}return Response.json(readUser())}
 if(u.pathname.endsWith('/token')){if(body.email!==email||body.password!==password)return new Response(null,{status:400});session=randomUUID();q('insert into auth.sessions(id,user_id,created_at) values('+lit(session)+'::uuid,'+lit(user)+'::uuid,clock_timestamp())');access='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub:user,session_id:session,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.synthetic';return Response.json({access_token:access,user:readUser()})}
 if(o.headers.Authorization!=='Bearer '+access||!session)return new Response(null,{status:401});
 if(u.pathname.endsWith('/logout')){q('delete from auth.sessions where id='+lit(session)+'::uuid');session=null;return new Response(null,{status:204})}
 if(u.pathname.endsWith('/user'))return Response.json(readUser());
 if(u.pathname.endsWith('/kiosko_gateway')){const claims={session_id:session,app_metadata:readUser().app_metadata};try{const script="set role authenticated;select set_config('request.jwt.claim.sub',"+lit(user)+",false);select set_config('request.jwt.claims',"+lit(JSON.stringify(claims))+",false);select public.kiosko_gateway("+lit(body.p_operation)+","+lit(JSON.stringify(body.p_args))+"::jsonb,"+(body.p_actor?lit(body.p_actor)+'::uuid':'null')+");";
   return Response.json(JSON.parse(q(script).split('\n').at(-1)))}catch{return new Response(null,{status:403})}
 }
 throw Error('unknown fixture route');
};
const integration=createKioskoIdentityIntegration({issuerQuery,activatorQuery,auth:{origin:'https://auth.example.invalid',anon:'public-fixture',service:'server-fixture',fetcher:authFetch},resolveTrustedSource:c=>c.trusted?'ci-loopback':null,passwordAllowed:async()=>true,key:new Uint8Array(32).fill(4),crypto:webcrypto});
const handler=createKioskoIdentityHandler({integration,origins:[origin]});
const broker=createSessionBroker({authOrigin:'https://auth.example.invalid',publishableKey:'sb_publishable_fixture',appOrigin:origin,fetcher:authFetch});
const client=createIdentityClient({endpoint:origin+'/identity',sessionPath:'/api/session',origin,fetcher:async(url,o)=>{const headers={...o.headers,Origin:origin,'Sec-Fetch-Site':'same-origin',...(cookie?{Cookie:cookie}:{})};const req=new Request(url,{method:o.method??'GET',headers,...(o.body?{body:o.body}:{})});const r=url.endsWith('/identity')?await handler(req,{trusted:true}):await broker(req);if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return r}});
const issued=await integration.provision(actor,{requestId:request,userId:user,organizationId:org,familyName:'Recette'});assert.equal(issued.identifier,'KS-RECETTE');
await assert.rejects(client.login(issued.identifier,'abcdefgh'));
const ticket=await client.begin(issued.identifier,issued.code);assert.equal(await client.complete(ticket,{identifier:'KS-RECETTE-FINAL',password:'abcdefgh',confirmation:'abcdefgh'}),'KS-RECETTE-FINAL');
assert.equal(q("select state from kiosko_private.identity_activation where user_id="+lit(user)+"::uuid"),'complete');
await assert.rejects(client.login(issued.identifier,'abcdefgh'));assert.equal(await client.login('KS-RECETTE-FINAL','abcdefgh'),true);assert.equal(await client.hasSession(),true);
const ctx=await authFetch('https://auth.example.invalid/rest/v1/rpc/kiosko_gateway',{headers:{Authorization:'Bearer '+access},body:JSON.stringify({p_operation:'workspace_context',p_args:{},p_actor:null})});const c=await ctx.json();assert.equal(c.actor,user);assert.ok(c.sites.length>0);
console.log('PASS Identity V2 browser contract / HTTP handler / real PostgreSQL worker ACL / simulated Auth rotation / session broker / actual workspace context');
