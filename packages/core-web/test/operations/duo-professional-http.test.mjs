import test from 'node:test';import assert from 'node:assert/strict';
import {createProfessionalHttp} from '../../src/operations/duo-professional-http.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),origin='https://test.invalid',issuer=origin+'/auth/v1';
const scope={appId:'campus237',organizationId:id(1),siteId:id(2)},user=id(3),device=id(4),sessionId=id(5);
const command={id:id(6),schoolId:scope.siteId,studentId:id(7),yearId:id(8),claimId:id(9),expectedVersion:1};
const row={user_id:user,session_id:sessionId,app_code:'campus237',app_status:'active',organization_id:scope.organizationId,site_id:scope.siteId,device_id:device,device_status:'active',role_code:'accountant',expires_ms:null};
const claims={iss:issuer,aud:'authenticated',role:'authenticated',is_anonymous:false,sub:user,session_id:sessionId,exp:200};
const intent={status:'verified',command,actorId:user,deviceId:device,role:'accountant',expiresAt:200};
const make=(over={})=>createProfessionalHttp({appId:scope.appId,origin,issuer,clock:()=>100,authClient:{auth:{getClaims:async()=>({data:{claims}})}},readCredential:async()=>({token:'synthetic',organizationId:scope.organizationId,siteId:scope.siteId}),pool:{connect:async()=>({query:async()=>({rows:[row]}),release(){}})},businessPool:{connect:async()=>({query:async sql=>({rows:sql.startsWith('SELECT i.body')?[{body:intent}]:[]}),release(){}})},commandHandler:async()=>new Response('{}'),executeBusiness:async()=>({status:'committed'}),...over});
const get=()=>new Request(origin+'/api/duo/business');
const post=(body={id:command.id},o=origin)=>new Request(origin+'/api/duo/business',{method:'POST',headers:{origin:o,'content-type':'application/json'},body:JSON.stringify(body)});
test('business directory exposes reference only',async()=>{const r=await make()(get());assert.equal(r.status,200);assert.deepEqual(await r.json(),{references:[{id:command.id,siteId:scope.siteId,action:'school.payment'}]})});
test('authorized business operation dispatches original server command',async()=>{let seen;const r=await make({executeBusiness:async x=>{seen=x;return {status:'committed'}}})(post());assert.equal(r.status,200);assert.equal(seen.operation,'payment');assert.deepEqual(seen.command,command);assert.deepEqual(await r.json(),{status:'committed',id:command.id,actorId:user,deviceId:device})});
test('client supplied amount rejected',async()=>assert.equal((await make()(post({id:command.id,amount:1}))).status,400));
test('foreign origin denied',async()=>assert.equal((await make()(post({id:command.id},'https://foreign.invalid'))).status,403));
test('server review is not a success',async()=>assert.equal((await make({executeBusiness:async()=>({status:'review_required'})})(post())).status,422));
test('no authorized session no directory',async()=>assert.equal((await make({readCredential:async()=>null})(get())).status,401));

test('different command reference denied even if directory adapter returns a mismatched row',async()=>assert.equal((await make()(post({id:id(999)}))).status,422));
