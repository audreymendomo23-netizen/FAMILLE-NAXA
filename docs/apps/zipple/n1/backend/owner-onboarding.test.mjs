import assert from 'node:assert/strict';
import test from 'node:test';
import {createZippleOwnerOnboarding} from './owner-onboarding.mjs';

const request='20000000-0000-4000-8000-000000000001';
const owner='10000000-0000-4000-8000-000000000002';
const attempt='30000000-0000-4000-8000-000000000001';
const login='zp-'+request.replaceAll('-','');
const alias=login+'@example.invalid';
const previous='Fixture-old-password';
const current='Fixture-new-password';
const input={identifier:login,currentPassword:previous,newPassword:current,locale:'fr',acceptances:{privacy:'p1',terms:'t1'}};
const bundle=[
  {kind:'privacy',version:'p1',title:'Confidentialité de recette',content:'Texte de recette uniquement.'},
  {kind:'terms',version:'t1',title:'Conditions de recette',content:'Texte de recette uniquement.'}
];

function fixture({docs=bundle, mismatch=false, lostReply=false, skipWrite=false, noMarker=false}={}) {
  const record={request_id:request,auth_user_id:owner,auth_alias:alias,rotation_attempt:null,state:'staged'};
  let password=previous;
  const user={id:mismatch?attempt:owner,email:alias,email_confirmed_at:'confirmed',app_metadata:{app_code:'zipple',zipple_provision_request:request}};
  const actions=[];
  const service=createZippleOwnerOnboarding({
    newAttempt:()=>attempt,
    rateLimit:async({identifier})=>assert.equal(identifier,login),
    verifyPassword:async(email,key)=>email===alias&&key===password?structuredClone(user):null,
    rotatePassword:async(id,key,meta)=>{
      assert.equal(id,owner);
      actions.push('rotate');
      if(!skipWrite){
        password=key;
        if(!noMarker)user.app_metadata=meta;
      }
      if(lostReply)throw Error('no response');
    },
    rpc:async(name,body)=>{
      if(name==='zp_owner_onboarding_identity')return structuredClone(record);
      if(name==='zp_owner_documents')return body.p_locale==='fr'?docs:null;
      if(name==='zp_begin_owner_rotation'){
        assert.equal(body.p_auth_user_id,owner);
        if(record.rotation_attempt)return false;
        record.rotation_attempt=body.p_attempt_id;
        record.state='rotating';
        actions.push('reserve');
        return true;
      }
      if(name==='zp_complete_owner_onboarding'){
        assert.equal(body.p_auth_user_id,owner);
        assert.equal(body.p_attempt_id,attempt);
        assert.deepEqual(body.p_acceptances,input.acceptances);
        record.state='complete';
        actions.push('complete');
        return true;
      }
      assert.fail('Unexpected RPC');
    }
  });
  return {service,actions};
}

test('returns only the required approved documents to the staged owner', async()=>{
  const {service}=fixture();
  assert.deepEqual(await service.requirements({identifier:login,password:previous,locale:'fr'}),
    {state:'onboarding_required',locale:'fr',documents:bundle});
  assert.deepEqual(await service.requirements({identifier:login,password:'wrong',locale:'fr'}),{state:'denied'});
});

test('requires exact acceptance of both approved document versions before password mutation', async()=>{
  for(const acceptances of [{},{privacy:'old',terms:'t1'},{privacy:'p1',terms:'t1',unrelated:'u'}]){
    const {service,actions}=fixture();
    assert.deepEqual(await service.complete({...input,acceptances}),{state:'acceptances_required'});
    assert.deepEqual(actions,[]);
  }
  const {service,actions}=fixture({docs:[bundle[0]]});
  assert.deepEqual(await service.complete(input),{state:'documents_unavailable'});
  assert.deepEqual(actions,[]);
});

test('verified ZIPPLE scope and a different strong password are prerequisites',async()=>{
  const mismatched=fixture({mismatch:true});
  assert.deepEqual(await mismatched.service.complete(input),{state:'denied'});
  assert.deepEqual(mismatched.actions,[]);
  const {service,actions}=fixture();
  assert.deepEqual(await service.complete({...input,newPassword:previous}),{state:'invalid_password'});
  assert.deepEqual(actions,[]);
});

test('single rotation, fresh new password grant, and native activation',async()=>{
  const {service,actions}=fixture();
  assert.deepEqual(await service.complete(input),{state:'complete'});
  assert.deepEqual(actions,['reserve','rotate','complete']);
  assert.deepEqual(await service.complete(input),{state:'complete'});
  assert.deepEqual(actions,['reserve','rotate','complete']);
  assert.deepEqual(await service.requirements({identifier:login,password:previous,locale:'fr'}),{state:'denied'});
});

test('provider response lost after commit is reconciled without another write',async()=>{
  const {service,actions}=fixture({lostReply:true});
  assert.deepEqual(await service.complete(input),{state:'review_required'});
  assert.deepEqual(await service.complete(input),{state:'complete'});
  assert.deepEqual(actions,['reserve','rotate','complete']);
});

test('uncertain failed write or a missing trusted rotation marker cannot activate the member',async()=>{
  const noWrite=fixture({lostReply:true,skipWrite:true});
  assert.deepEqual(await noWrite.service.complete(input),{state:'review_required'});
  assert.deepEqual(await noWrite.service.complete({...input,currentPassword:'wrong temporary',newPassword:previous}),{state:'denied'});
  assert.deepEqual(noWrite.actions,['reserve','rotate']);
  const noMarker=fixture({noMarker:true});
  assert.deepEqual(await noMarker.service.complete(input),{state:'review_required'});
  assert.deepEqual(noMarker.actions,['reserve','rotate']);
});

test('actual ZIPPLE gateway keeps onboarding off by default and enforces origin',async()=>{
  const {createSupabaseZipple}=await import('./adapter.mjs');
  const host='https://zipple.fixture.invalid';
  const req=(origin)=>new Request(host+'/owner/onboarding/requirements',{
    method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({app_id:'ZIPPLE'})
  });
  const handler=createSupabaseZipple({url:host,anonKey:'fixture-anon',serviceKey:'fixture-service',origins:[host],
    fetcher:async()=>assert.fail('Disabled route must not contact Supabase')});
  assert.equal((await handler(req(host))).status,404);
  assert.equal((await handler(req('https://other.fixture.invalid'))).status,403);
});

test('actual ZIPPLE gateway authorizes Auth server-side and exposes no session or credentials',async()=>{
  const {createSupabaseZipple}=await import('./adapter.mjs');
  const host='https://zipple.fixture.invalid';
  const api='https://supabase.fixture.invalid';
  const identity={id:owner,email:alias,email_confirmed_at:'confirmed',app_metadata:{app_code:'zipple',zipple_provision_request:request}};
  let password=previous;
  let rotationAttempt;
  const revoked=[];
  let updates=0;
  const handler=createSupabaseZipple({url:api,anonKey:'fixture-anon',serviceKey:'fixture-service',origins:[host],ownerOnboarding:true,
    async fetcher(url,options){
      const path=new URL(url).pathname;
      const action=path.split('/').at(-1);
      const body=options.body===undefined?undefined:JSON.parse(options.body);
      if(action==='zp_rate_limit')return Response.json(true);
      if(action==='zp_owner_onboarding_identity')return Response.json({request_id:request,auth_user_id:owner,auth_alias:alias,state:rotationAttempt?'rotating':'staged',rotation_attempt:rotationAttempt});
      if(action==='zp_owner_documents')return Response.json(bundle);
      if(action==='token'){
        assert.equal(options.headers.apikey,'fixture-anon');
        return body.email===alias && body.password===password
          ?Response.json({access_token:'internal-go-true-token',user:identity})
          :Response.json({}, {status:400});
      }
      if(action==='logout'){
        assert.equal(new URL(url).searchParams.get('scope'),'local');
        assert.equal(options.headers.Authorization,'Bearer internal-go-true-token');
        revoked.push(action);
        return new Response(null,{status:204});
      }
      if(action==='zp_begin_owner_rotation'){
        rotationAttempt=body.p_attempt_id;
        return Response.json(true);
      }
      if(path==='/auth/v1/admin/users/'+owner){
        assert.equal(options.headers.Authorization,'Bearer fixture-service');
        updates++;
        password=body.password;
        identity.app_metadata=body.app_metadata;
        return Response.json({id:owner});
      }
      if(action==='zp_complete_owner_onboarding'){
        assert.equal(body.p_attempt_id,rotationAttempt);
        assert.equal(identity.app_metadata.zipple_owner_rotation,rotationAttempt);
        return Response.json(true);
      }
      assert.fail('Unexpected request to '+path);
    }});
  const requestFor=(action,data)=>new Request(host+'/owner/onboarding/'+action,{
    method:'POST',headers:{origin:host,'Content-Type':'application/json'},body:JSON.stringify({app_id:'ZIPPLE',...data})
  });
  const docs=await handler(requestFor('requirements',{identifier:login,password:previous,locale:'fr'}));
  assert.equal(docs.status,200);
  assert.equal(docs.headers.get('access-control-allow-origin'),host);
  assert.equal(docs.headers.get('cache-control'),'no-store');
  assert.deepEqual(await docs.json(),{state:'onboarding_required',locale:'fr',documents:bundle});
  const result=await handler(requestFor('complete',input));
  assert.deepEqual(await result.json(),{state:'complete'});
  assert.equal(updates,1);
  assert.equal(revoked.length,3);
});
