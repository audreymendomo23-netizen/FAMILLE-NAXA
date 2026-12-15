import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {scryptSync} from "node:crypto";
import {copyFile, mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";

// Usage: node my-naxa-v8-bootik-readiness.test.mjs /path/to/reviewed-v8-export
// The private bundle is not checked in. No network or hosted writes are permitted.
const [source,...extra]=process.argv.slice(2);
assert.ok(source&&!extra.length,"Supply an exact privately exported v8 bundle directory");
const work=await mkdtemp(join(tmpdir(),"bootik-v8-test-"));
try {
  const generator=fileURLToPath(new URL("./my-naxa-v8-bootik-readiness-patch.mjs",import.meta.url));
  execFileSync(process.execPath,[generator,join(source,"handler.mjs"),join(work,"handler.mjs")],{stdio:"pipe"});
  for(const f of ["owner-provision-adapter.mjs","client-access-reset.mjs"])await copyFile(join(source,f),join(work,f));
  const {createClientProvisionHandler}=await import(pathToFileURL(join(work,"handler.mjs")).href);
  const ids={
    actor:"a0000000-0000-4000-8000-000000000001",
    session:"a0000000-0000-4000-8000-000000000002",
    event:"a0000000-0000-4000-8000-000000000003",
    user:"a0000000-0000-4000-8000-000000000004"
  };
  const host="https://bootik-fixture.invalid";
  const token="fixture."+Buffer.from(JSON.stringify({sub:ids.actor,session_id:ids.session,aal:"aal2"})).toString("base64url")+".fixture";
  const anon="synthetic-public-key",service="synthetic-service-key";
  const login="bk-"+ids.event.replaceAll("-","");
  const scope={p_id:ids.event,p_app:"bootik",p_actor:ids.actor,p_session:ids.session};
  const payload={action:"create",app:"bootik",request_id:ids.event,organization:"Site démo",site:"Douala démo",
    activity:"Commerce démo",owner:"Responsable démo",universe:"retailer",profile:"boutique",identity_verified:true,customer_consent:true};
  const send=(obj,status=200)=>new Response(JSON.stringify(obj),{status});
  let health={status:"ready",transport:"fixed-rpc-v2-candidate"},role="administrator",pending="not_found",authCalls=0,ownerCalls=0,finishCalls=0;
  let ownerArgs,finishedOrg;
  const calls=[];
  const fakeFetch=async(url,options)=>{
    assert.ok(url.startsWith(host+"/"));
    assert.equal(options.redirect,"error");
    const path=url.slice(host.length);
    calls.push(path);
    const b=options.body==null?null:JSON.parse(options.body);
    if(path==="/auth/v1/user"){assert.equal(options.headers.authorization,"Bearer "+token);return send({id:ids.actor,app_metadata:{app_code:"naxa-control"}});}
    if(path==="/functions/v1/bootik-gateway/healthz"){assert.equal(options.method,"GET");return send(health);}
    if(path.endsWith("_dashboard"))return send({role});
    assert.equal(options.headers.apikey,service);
    assert.equal(options.headers.authorization,"Bearer "+service);
    if(path.endsWith("_native_client_reserve")){assert.deepEqual(b,scope);if(pending!=="not_found")return send(false);pending="reserved";return send(true);}
    if(path.endsWith("_native_client_status")){assert.deepEqual(b,scope);return send(pending);}
    if(path==="/auth/v1/admin/users"){
      authCalls++;
      assert.equal(pending,"reserved");
      assert.equal(b.email,login+"@example.invalid");
      assert.deepEqual(b.app_metadata,{app_code:"bootik",bootik_provision_request:ids.event});
      return send({id:ids.user});
    }
    if(path.endsWith("_bootik_owner_create")){
      ownerCalls++;
      ownerArgs=b;
      assert.equal(b.p_event,ids.event);
      assert.equal(b.p_actor,ids.actor);
      assert.equal(b.p_session,ids.session);
      assert.match(b.p_salt,/^[a-f0-9]{32}$/);
      assert.match(b.p_hash,/^[a-f0-9]{128}$/);
      assert.equal(b.p_payload.identifier,login);
      assert.equal(b.p_payload.central_user_id,ids.user);
      return send({state:"provisioned",fresh:true,member_id:ids.user,organization_id:b.p_payload.organization_id,
        site_id:b.p_payload.site_id,identifier:login});
    }
    if(path.endsWith("_native_client_finish")){
      finishCalls++;
      assert.equal(b.p_org,ownerArgs.p_payload.organization_id);
      assert.equal(b.p_user,ids.user);
      assert.deepEqual({p_id:b.p_id,p_app:b.p_app,p_actor:b.p_actor,p_session:b.p_session},scope);
      finishedOrg=b.p_org;
      pending="complete";
      return send(true);
    }
    throw Error("Unexpected fixture route");
  };
  const handler=createClientProvisionHandler({url:host,anon,service,fetcher:fakeFetch,enabledApps:["bootik"]});
  const call=(b)=>handler(new Request(host+"/functions/v1/naxa-control-client-provision",{
    method:"POST",headers:{authorization:"Bearer "+token},body:JSON.stringify(b)}));
  assert.equal((await (await call({action:"capabilities"})).json()).applications[0].code,"bootik");
  assert.equal((await (await call({...payload,action:"status"})).json()).status,"not_found");
  role="viewer";
  let from=calls.length;
  assert.equal((await call(payload)).status,403);
  assert.ok(calls.slice(from).every(p=>p==="/auth/v1/user"||p.endsWith("_dashboard")));
  role="administrator";
  health={status:"ready",transport:"fixed-rpc-v3"};
  from=calls.length;
  assert.equal((await call(payload)).status,503);
  assert.ok(calls.slice(from).every(p=>p==="/auth/v1/user"||p.endsWith("_dashboard")||p.endsWith("/healthz")));
  health={status:"ready",transport:"fixed-rpc-v2-candidate"};
  const first=await call(payload);
  assert.equal(first.status,200);
  const candidate=await first.json();
  assert.equal(candidate.status,"onboarding_required");
  assert.equal(candidate.login_id,login);
  assert.equal(candidate.request_id,ids.event);
  assert.equal(candidate.require_password_change,true);
  assert.ok(finishedOrg);
  assert.equal(scryptSync(candidate.temporary_password,Buffer.from(ownerArgs.p_salt,"hex"),64).toString("hex"),ownerArgs.p_hash);
  const replay=await call(payload);
  assert.equal(replay.status,403);
  assert.ok(!Object.hasOwn(await replay.json(),"temporary_password"));
  assert.deepEqual([authCalls,ownerCalls,finishCalls],[1,1,1]);
  assert.deepEqual(await (await call({...payload,action:"status"})).json(),{ok:true,status:"complete"});
  console.log("BOOTIK_MY_NAXA_V8_SYNTHETIC_ENTRYPOINT_PASS");
} finally {
  await rm(work,{recursive:true,force:true});
}
