import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {generateKeyPairSync,sign,verify,randomUUID} from 'node:crypto';
import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {createHotelProfessionalHttp} from '../apps/web/naxa-hotel/server/professional-http.mjs';
import {createCampusProfessionalHttp} from '../apps/web/campus237/server/professional-http.mjs';
import {createWorkspaceDirectory} from '../packages/core-web/src/operations/duo-workspace-directory.mjs';
import {createDuoTaskPostgres} from '../packages/core-web/src/operations/duo-task-postgres.mjs';
const {Pool}=createRequire(import.meta.url)('pg');
const url=new URL(process.env.DATABASE_URL);
if(url.hostname!=='localhost'||url.pathname!=='/tasks_lab')throw Error('ISOLATED_DATABASE_REQUIRED');
const admin=new Pool({connectionString:url.href,max:4});
const pool={async connect(){const db=await admin.connect();try{
 await db.query('SET SESSION AUTHORIZATION duo_identity_fixture');
 return {query:(...args)=>db.query(...args),release:()=>db.release(true)};
 }catch(e){db.release(true);throw e}}};
test.after(()=>admin.end());
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const token=claims=>{const data=b64({alg:'EdDSA',typ:'JWT'})+'.'+b64(claims);return data+'.'+sign(null,Buffer.from(data),privateKey).toString('base64url')};
// Local cryptographic issuer fixture, not Supabase Auth. No mocked database identity or task authorization.
const authClient={auth:{async getClaims(jwt){try{const [h,p,s,...extra]=jwt.split('.');if(extra.length||JSON.parse(Buffer.from(h,'base64url')).alg!=='EdDSA'||!verify(null,Buffer.from(h+'.'+p),publicKey,Buffer.from(s,'base64url')))return {error:true};return {data:{claims:JSON.parse(Buffer.from(p,'base64url'))}}}catch{return {error:true}}}}};
async function seedActor({app,appCode,org,site,role}){
 const user=randomUUID(),session=randomUUID(),device=randomUUID(),membership=randomUUID(),assignment=randomUUID();
 await admin.query('INSERT INTO auth.sessions VALUES($1,$2,$3,now()+interval \'1 hour\')',[session,user,'famille:'+appCode]);
 await admin.query("INSERT INTO famille_core.memberships VALUES($1,$2,$3,$4,'active')",[membership,user,app,org]);
 await admin.query("INSERT INTO famille_core.role_catalog VALUES($1,$2,'location')",[app,role]);
 await admin.query("INSERT INTO famille_core.role_assignments VALUES($1,$2,$3,$4,$5,$6,'active',now()-interval '1 hour',now()+interval '1 hour')",[assignment,membership,app,org,role,site]);
 await admin.query("INSERT INTO famille_private.account_devices VALUES($1,$2,$3,$4,'active',$5,$6)",[device,session,user,appCode,org,site]);
 return {user,session,device,assignment};
}
for(const [appId,appCode,kind,leadRole,staffRole,factory] of [['naxa-hotel','naxa_hotel','cleaning','manager','housekeeping',createHotelProfessionalHttp],['campus237','campus237','lesson_recovery','director','teacher',createCampusProfessionalHttp]]){
 test(appId+' isolated activation via signed identity, actual PostgreSQL joins and HTTPS app gateway',async()=>{
  const app=randomUUID(),org=randomUUID(),site=randomUUID(),otherSite=randomUUID(),source=randomUUID(),proof=randomUUID();
  const scope={appId,organizationId:org,siteId:site};
  await admin.query("INSERT INTO famille_core.applications VALUES($1,$2,'active')",[app,appCode]);
  await admin.query("INSERT INTO famille_core.organization_apps VALUES($1,$2,'active')",[org,app]);
  for(const id of [site,otherSite])await admin.query("INSERT INTO famille_core.locations VALUES($1,$2,'active',NULL)",[id,org]);
  const lead=await seedActor({app,appCode,org,site,role:leadRole}),staff=await seedActor({app,appCode,org,site,role:staffRole});
  const k=[appId,org,site],writeRef=async(kind,id,extra)=>admin.query('INSERT INTO duo_tasks_candidate.references(app_id,organization_id,site_id,kind,id,body) VALUES($1,$2,$3,$4,$5,$6)',[...k,kind,id,JSON.stringify({...scope,id,verified:true,sourceVersion:1,...extra})]);
  await writeRef('source',source,{kind,state:'requires_action',dueAt:Date.now()+60000});
  await writeRef('staff',staff.user,{role:staffRole,active:true});
  let handler,origin;
  const server=createServer({key:readFileSync(process.env.DUO_TLS_KEY),cert:readFileSync(process.env.DUO_TLS_CERT)},async(req,res)=>{
   try{const parts=[];for await(const chunk of req)parts.push(chunk);const body=Buffer.concat(parts);const r=await handler(new Request(origin+req.url,{method:req.method,headers:req.headers,...(body.length?{body}: {})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch{res.writeHead(500);res.end()}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  try{
   origin='https://127.0.0.1:'+server.address().port;const issuer=origin+'/auth/v1';
   const claims=a=>({iss:issuer,aud:'authenticated',role:'authenticated',is_anonymous:false,sub:a.user,session_id:a.session,exp:Math.floor(Date.now()/1000)+600});
   const headers=(a,extra={})=>({origin,authorization:'Bearer '+token(claims(a)),'x-duo-native':'1','x-duo-organization':org,'x-duo-site':site,'x-duo-actor':a.user,'x-duo-device':a.device,...extra});
   const readCredential=async req=>{const t=/^Bearer (.+)$/.exec(req.headers.get('authorization')??'')?.[1];return t?{token:t,organizationId:req.headers.get('x-duo-organization'),siteId:req.headers.get('x-duo-site')}:null};
   const options={origin,issuer,authClient,pool,businessPool:pool,taskPool:pool,readCredential,allowNativeTaskActions:true};
   handler=factory(options);
   const get=(a,path='/api/duo/native-task-session',extra={})=>fetch(origin+path,{headers:headers(a,extra)});
   const bootstrap=await get(lead);assert.equal(bootstrap.status,200);const session=await bootstrap.json();assert.equal(session.actorId,lead.user);assert.equal(session.deviceId,lead.device);
   assert.equal((await get(lead,undefined,{'x-duo-site':otherSite})).status,401);
   assert.equal((await get(lead,undefined,{authorization:'Bearer '+token({...claims(lead),exp:1})})).status,401);
   const parts=token(claims(lead)).split('.');parts[1]=b64({...claims(lead),sub:staff.user});
   assert.equal((await get(lead,undefined,{authorization:'Bearer '+parts.join('.')})).status,401);
   const directory=createWorkspaceDirectory({...options,appId,enableTaskDashboard:true});
   const access=await directory.access(new Request(origin+'/api/duo/tasks',{headers:headers(lead)}));
   assert.ok(access);
   const service=createDuoTaskPostgres({pool});
   assert.equal((await service.cycle(access,{businessDate:new Date().toISOString().slice(0,10),slot:'morning',enqueueNotice:async n=>({status:'queued',dedupeKey:n.dedupeKey})})).ingested,1);
   const getTasks=async a=>{const r=await get(a,'/api/duo/task-actions');assert.equal(r.status,200);return (await r.json()).rows};
   const row=(await getTasks(lead))[0];assert.equal(row.kind,kind);
   const send=(a,action,version,referenceId)=>fetch(origin+'/api/duo/task-actions',{method:'POST',headers:headers(a,{'content-type':'application/json'}),body:JSON.stringify({taskId:row.id,eventId:randomUUID(),action,expectedVersion:version,...(referenceId?{referenceId}:{})})});
   assert.equal((await send(lead,'assign',0,staff.user)).status,200);
   assert.equal((await send(staff,'start',1)).status,200);
   assert.equal((await send(staff,'complete',2,proof)).status,422);
   await writeRef('evidence',proof,{taskId:row.id,sourceId:source,state:'completed'});
   const complete=await send(staff,'complete',2,proof);assert.equal(complete.status,200);assert.equal((await complete.json()).state,'completed');
   await admin.query("UPDATE famille_private.account_devices SET status='revoked' WHERE id=$1",[staff.device]);
   assert.equal((await get(staff)).status,401);
   await admin.query("UPDATE famille_core.applications SET status='planned' WHERE id=$1",[app]);
   assert.equal((await get(lead)).status,401);
   console.log(appId,'ACTIVATION_SIGNED_IDENTITY_TLS PASS');
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
 });
}
