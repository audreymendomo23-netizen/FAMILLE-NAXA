import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHmac} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createControlClient} from '../../apps/web/naxa-control/src/client.mjs';
const {API_URL:base,DB_URL:db,ANON_KEY:anon,SERVICE_ROLE_KEY:admin}=process.env;
assert.equal(base,'http://127.0.0.1:54321');assert.match(db,/^postgresql:\/\/postgres:.*@127\.0\.0\.1:54322\/postgres$/);assert.ok(anon&&admin);
const project='https://idupfjbkwjcavyisxteo.supabase.co';
const email='administrator-'+randomUUID()+'@example.test',password=randomBytes(32).toString('base64url')+'Aa1!';
async function adminRequest(path,body){const r=await fetch(base+path,{method:'POST',headers:{apikey:admin,authorization:'Bearer '+admin,'content-type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error('Admin API failed: '+r.status);return r.json();}
const u=await adminRequest('/auth/v1/admin/users',{email,password,email_confirm:true,app_metadata:{app_code:'naxa-control'}});
assert.match(u.id,/^[0-9a-f-]{36}$/);
const bootstrap=()=>execFileSync('psql',[db,'-X','-v','ON_ERROR_STOP=1','-v','operator_uuid='+u.id,'-v','operator_email='+email,'-f','docs/naxa-control/operations/bootstrap-first-administrator.sql'],{stdio:'pipe'});
bootstrap();assert.throws(bootstrap);
let providerEnrollmentChecked=false;
const client=createControlClient({url:project,key:'sb_publishable_fixture',fetcher:async(url,init)=>{const local=new URL(url.replace(project,base));assert.equal(local.origin,base);const res=await fetch(local,{...init,headers:{...init.headers,apikey:anon}});if(res.ok&&local.pathname.endsWith('/factors')&&init.method==='POST'){const p=await res.clone().json();assert.equal(typeof p.totp?.uri,'string');const u=new URL(p.totp.uri);assert.equal(u.protocol,'otpauth:');assert.equal(u.hostname,'totp');assert.equal(u.searchParams.get('secret')?.toUpperCase(),p.totp.secret.toUpperCase());providerEnrollmentChecked=true;}if(!res.ok){const route=local.pathname.replace(/\/[0-9a-f-]{36}(?=\/|$)/gi,'/:id');let code='unclassified';try{const body=await res.clone().json();const candidate=body?.error_code??body?.code;if(typeof candidate==='string'&&/^[a-z][a-z0-9_]{0,79}$/.test(candidate))code=candidate;}catch{}console.error('CONTROL_LOCAL_HTTP_FAILURE',init.method,route,res.status,code);}return res;}});
const session=await client.login(email,password);assert.ok(session.enrollmentSecret);assert.equal(providerEnrollmentChecked,true);assert.ok(session.enrollmentQr?.startsWith('data:image/svg+xml;charset=utf-8,'),'local QR generated independently from actual Auth secret');
await assert.rejects(client.dashboard(session.token));
function totp(secret){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,value=0;const bytes=[];for(const char of secret.toUpperCase().replace(/=+$/,'')){value=(value<<5)|alphabet.indexOf(char);bits+=5;if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8;}}const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const mac=createHmac('sha1',Buffer.from(bytes)).update(counter).digest();const off=mac[mac.length-1]&15;return String((mac.readUInt32BE(off)&0x7fffffff)%1000000).padStart(6,'0');}
if(Date.now()%30000>26000)await new Promise(r=>setTimeout(r,4500));
const token=await client.verify(session.token,session.factors[0].id,totp(session.enrollmentSecret));assert.equal(JSON.parse(Buffer.from(token.split('.')[1],'base64url')).aal,'aal2');assert.equal((await client.dashboard(token)).role,'administrator');
const initial=await client.dashboard(token);
assert.ok(Array.isArray(initial.applications));assert.ok(Array.isArray(initial.accounts));assert.ok(Array.isArray(initial.organizations));assert.ok(Array.isArray(initial.decisions));
await assert.rejects(client.sessionAllowed(token)); // deliberately not installed in hosted-compatible baseline
await client.logout(token);await assert.rejects(client.dashboard(token));
const second=await client.login(email,password);assert.equal(second.enrollmentSecret,undefined);assert.equal(second.enrollmentQr,undefined);assert.ok(second.factors.length);
if(Date.now()%30000>26000)await new Promise(r=>setTimeout(r,4500));
const again=await client.verify(second.token,second.factors[0].id,totp(session.enrollmentSecret));assert.equal((await client.dashboard(again)).role,'administrator');
execFileSync('psql',[db,'-X','-v','ON_ERROR_STOP=1','-c',"update naxa_control_private.operators set active=false where user_id='"+u.id+"'"],{stdio:'pipe'});
await assert.rejects(client.dashboard(again));await client.logout(again);
console.log('REAL_LOCAL_MINIMAL_ADMIN_MFA_REVOCATION_PASS');
