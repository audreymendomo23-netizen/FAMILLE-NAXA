import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHmac} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createControlClient} from '../../apps/web/naxa-control/src/client.mjs';
const {API_URL:base,DB_URL:db,ANON_KEY:anon,SERVICE_ROLE_KEY:admin}=process.env;
assert.equal(base,'http://127.0.0.1:54321');assert.match(db,/^postgresql:\/\/postgres:.*@127\.0\.0\.1:54322\/postgres$/);assert.ok(anon&&admin);
const project='https://idupfjbkwjcavyisxteo.supabase.co';
const email='support-'+randomUUID()+'@example.test',password=randomBytes(32).toString('base64url')+'Aa1!';
async function adminRequest(path,body){const r=await fetch(base+path,{method:'POST',headers:{apikey:admin,authorization:'Bearer '+admin,'content-type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error('Admin API failed: '+r.status);return r.json();}
const u=await adminRequest('/auth/v1/admin/users',{email,password,email_confirm:true,app_metadata:{app_code:'naxa-control'}});
assert.match(u.id,/^[0-9a-f-]{36}$/);
const bootstrap=()=>execFileSync('psql',[db,'-X','-v','ON_ERROR_STOP=1','-v','operator_uuid='+u.id,'-v','operator_email='+email,'-f','docs/naxa-control/operations/bootstrap-first-support.sql'],{stdio:'pipe'});
bootstrap();assert.throws(bootstrap);
// Explicit synthetic scope on the disposable instance only, never a production bootstrap grant.
execFileSync('psql',[db,'-X','-v','ON_ERROR_STOP=1','-c',"update famille_core.applications set status='active' where code='zipple';insert into naxa_control_private.operator_app_scopes(user_id,app_id) select '"+u.id+"'::uuid,id from famille_core.applications where code='zipple'"],{stdio:'pipe'});
const client=createControlClient({url:project,key:'sb_publishable_fixture',fetcher:async(url,init)=>{const local=new URL(url.replace(project,base));assert.equal(local.origin,base);const res=await fetch(local,{...init,headers:{...init.headers,apikey:anon}});if(!res.ok){const route=local.pathname.replace(/\/[0-9a-f-]{36}(?=\/|$)/gi,'/:id');let code='unclassified';try{const body=await res.clone().json();const candidate=body?.error_code??body?.code;if(typeof candidate==='string'&&/^[a-z][a-z0-9_]{0,79}$/.test(candidate))code=candidate;}catch{}console.error('CONTROL_LOCAL_HTTP_FAILURE',init.method,route,res.status,code);}return res;}});
const session=await client.login(email,password);assert.ok(session.enrollmentSecret);
await assert.rejects(client.dashboard(session.token));
function totp(secret){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,value=0;const bytes=[];for(const char of secret.toUpperCase().replace(/=+$/,'')){value=(value<<5)|alphabet.indexOf(char);bits+=5;if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8;}}const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const mac=createHmac('sha1',Buffer.from(bytes)).update(counter).digest();const off=mac[mac.length-1]&15;return String((mac.readUInt32BE(off)&0x7fffffff)%1000000).padStart(6,'0');}
if(Date.now()%30000>26000)await new Promise(r=>setTimeout(r,4500));
const token=await client.verify(session.token,session.factors[0].id,totp(session.enrollmentSecret));assert.equal(JSON.parse(Buffer.from(token.split('.')[1],'base64url')).aal,'aal2');assert.equal((await client.dashboard(token)).role,'support');
assert.equal((await client.profileGet(token)).access_free,true);assert.equal((await client.profileUpdate(token,'+237699000000',null,'en',false)).language,'en');
await assert.rejects(client.operatorList(token,''));assert.equal(await client.sessionAllowed(token),true);
const thread=randomUUID(),message=randomUUID(),proof=randomBytes(32).toString('hex');
const visitor=(action,id,body)=>adminRequest('/rest/v1/rpc/naxa_control_chat_visitor',{p_action:action,p_thread:thread,p_token:proof,p_product:action==='start'?'zipple':null,p_message:id,p_body:body});
assert.equal((await visitor('start',message,'Message de recette')).length,1);
assert.ok((await client.chat(token,'list')).some(t=>t.id===thread));
assert.equal((await client.chat(token,'reply',thread,randomUUID(),'Réponse agent')).length,2);
assert.equal((await visitor('read',null,null))[1].body,'Réponse agent');
const foreign=randomUUID();
await adminRequest('/rest/v1/rpc/naxa_control_chat_visitor',{p_action:'start',p_thread:foreign,p_token:randomBytes(32).toString('hex'),p_product:'bootik',p_message:randomUUID(),p_body:'Foreign synthetic fixture'});
assert.ok(!(await client.chat(token,'list')).some(t=>t.id===foreign));
await assert.rejects(client.chat(token,'read',foreign));
await assert.rejects(client.chat(token,'reply',foreign,randomUUID(),'Forbidden'));
console.log('REAL_LOCAL_AUTH_SUPPORT_CHAT_SCOPE_PASS');
// Real provider-issued token: an explicit territorial restriction must close
// product-wide data, even if a session remains otherwise valid. Local fixture only.
const sql=q=>execFileSync('psql',[db,'-X','-v','ON_ERROR_STOP=1','-At','-c',q],{encoding:'utf8'}).trim();
const zippleApp=sql("select id from famille_core.applications where code='zipple'");
assert.match(zippleApp,/^[0-9a-f-]{36}$/);
sql("insert into naxa_control_private.operator_territories(user_id,region_code,territory) values ('"+u.id+"','LT','Douala') on conflict(user_id) do update set region_code=excluded.region_code,territory=excluded.territory");
try{
 const limited=await client.dashboard(token);
 assert.equal(limited.role,'support');
 for(const key of ['applications','tickets','recoveries'])assert.deepEqual(limited[key],[]);
 await assert.rejects(client.dashboard(token,zippleApp));
 assert.deepEqual(await client.chat(token,'list'),[]);
 await assert.rejects(client.chat(token,'read',thread));
 await assert.rejects(client.chat(token,'reply',thread,randomUUID(),'Forbidden territorial reply'));
}finally{
 sql("update naxa_control_private.operator_territories set region_code='ALL',territory=null where user_id='"+u.id+"'");
}
assert.ok((await client.dashboard(token)).applications.some(a=>a.id===zippleApp));
assert.equal((await client.chat(token,'read',thread)).length,2);
console.log('REAL_LOCAL_AUTH_SUPPORT_TERRITORY_PASS');


// Positive business paths for the existing scoped Finance/Support contracts.
// Auth identities, tickets and payment records are synthetic in the disposable
// stack; this does not qualify the managed STAFF creation path for these roles.
const financeEmail='finance-'+randomUUID()+'@example.test',financePassword=randomBytes(32).toString('base64url')+'Aa1!';
const financeUser=await adminRequest('/auth/v1/admin/users',{email:financeEmail,password:financePassword,email_confirm:true,app_metadata:{app_code:'naxa-control'}});
assert.match(financeUser.id,/^[0-9a-f-]{36}$/);
const foreignApp=sql("select id from famille_core.applications where code='bootik'");
assert.match(foreignApp,/^[0-9a-f-]{36}$/);
const ownTicket=randomUUID(),foreignTicket=randomUUID(),org=randomUUID(),plan=randomUUID(),sub=randomUUID(),intent=randomUUID();
sql("begin;insert into naxa_control_private.operators(user_id,role_code) values ('"+financeUser.id+"','finance');insert into naxa_control_private.operator_app_scopes(user_id,app_id) values ('"+financeUser.id+"','"+zippleApp+"');insert into naxa_control_private.operator_territories(user_id,region_code) values ('"+financeUser.id+"','ALL');insert into famille_core.support_tickets(id,user_id,app_id,subject,description) values ('"+ownTicket+"','"+financeUser.id+"','"+zippleApp+"','Fixture own ticket','Synthetic local test'),('"+foreignTicket+"','"+financeUser.id+"','"+foreignApp+"','Fixture foreign ticket','Synthetic local test');insert into famille_core.organizations(id,legal_name,organization_type) values ('"+org+"','Fixture real-auth finance','fixture');insert into famille_core.organization_apps(organization_id,app_id,status) values ('"+org+"','"+zippleApp+"','active');insert into famille_core.plans(id,app_id,code,name,amount_fcfa,billing_period) values ('"+plan+"','"+zippleApp+"','fixture-"+plan+"','Fixture plan',4000,'monthly');insert into famille_core.subscriptions(id,organization_id,app_id,plan_id,status,starts_at,ends_at) values ('"+sub+"','"+org+"','"+zippleApp+"','"+plan+"','active',now(),now()+interval '1 month');insert into famille_core.payment_intents(id,subscription_id,expected_amount_fcfa,channel,status) values ('"+intent+"','"+sub+"',4000,'fixture','matched');commit;");
try{
 const supportData=await client.dashboard(token);
 assert.ok(supportData.tickets.some(t=>t.id===ownTicket));
 assert.ok(!supportData.tickets.some(t=>t.id===foreignTicket));
 assert.equal(await client.transition(token,ownTicket,'open','in_progress','Synthetic authorized transition'),true);
 await assert.rejects(client.transition(token,foreignTicket,'open','in_progress','Synthetic forbidden transition'));
 assert.equal(sql("select status from famille_core.support_tickets where id='"+foreignTicket+"'"),'open');
 await assert.rejects(client.billingReconciliation(token));
 console.log('REAL_LOCAL_AUTH_SUPPORT_TICKET_SCOPE_PASS');
 const finSession=await client.login(financeEmail,financePassword);
 assert.ok(finSession.enrollmentSecret);
 await assert.rejects(client.dashboard(finSession.token));
 if(Date.now()%30000>26000)await new Promise(r=>setTimeout(r,4500));
 const finToken=await client.verify(finSession.token,finSession.factors[0].id,totp(finSession.enrollmentSecret));
 assert.equal(JSON.parse(Buffer.from(finToken.split('.')[1],'base64url')).aal,'aal2');
 const finData=await client.dashboard(finToken);
 assert.equal(finData.role,'finance');
 assert.ok(finData.payments.some(p=>p.id===intent));
 assert.ok(!('tickets' in finData));
 const diagnostic=await client.billingReconciliation(finToken,zippleApp);
 assert.equal(diagnostic.find(x=>x.intent_id===intent)?.reconciliation_status,'payment_unconfirmed');
 await assert.rejects(client.billingReconciliation(finToken,foreignApp));
 await assert.rejects(client.chat(finToken,'list'));
 await assert.rejects(client.transition(finToken,ownTicket,'in_progress','resolved','Synthetic wrong role'));
 await assert.rejects(client.operatorList(finToken,''));
 sql("update naxa_control_private.operator_territories set region_code='LT',territory='Douala' where user_id='"+financeUser.id+"'");
 assert.deepEqual(await client.billingReconciliation(finToken),[]);
 assert.deepEqual(await client.baCommissions(finToken),[]);
 await assert.rejects(client.baCommissions(finToken,zippleApp));
 sql("update naxa_control_private.operator_territories set region_code='ALL',territory=null where user_id='"+financeUser.id+"'");
 assert.ok((await client.billingReconciliation(finToken)).some(x=>x.intent_id===intent));
 await client.logout(finToken);
 await assert.rejects(client.billingReconciliation(finToken));
 console.log('REAL_LOCAL_AUTH_FINANCE_BUSINESS_SCOPE_PASS');
}finally{
 // Isolated fixtures only. Keep the auditable ticket history and identities
 // in this disposable stack; remove billing records before later suites.
 sql("begin;delete from famille_core.payment_intents where id='"+intent+"';delete from famille_core.subscriptions where id='"+sub+"';delete from famille_core.plans where id='"+plan+"';delete from famille_core.organization_apps where organization_id='"+org+"';delete from famille_core.organizations where id='"+org+"';commit;");
}

await assert.rejects(client.baCommissions(token));
await client.logout(token);await assert.rejects(client.dashboard(token));
console.log('REAL_LOCAL_AUTH_TOTP_ADMIN_BOOTSTRAP_CHAT_PASS');
