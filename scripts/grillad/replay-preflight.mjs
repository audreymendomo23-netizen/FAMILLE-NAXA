// Hosted acceptance is pinned to FAMILLE-NAXA; NAXA Replay has its own independent authorization.
import {appendFileSync} from 'node:fs';
const endpoint='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/grillad-replay';
const origin='http://127.0.0.1:4181';
function requireCheck(ok,message){if(!ok)throw Error(message);}
async function request(method,headers,body){return fetch(endpoint,{method,headers,...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)})}
try{
 if(process.argv[2]==='guards'){
  const preflight=await request('OPTIONS',{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,apikey,content-type'});
  requireCheck(preflight.status===204&&preflight.headers.get('access-control-allow-origin')===origin,'authorized OPTIONS or CORS failed');
  const denied=await request('OPTIONS',{Origin:'https://example.invalid','Access-Control-Request-Method':'POST'});
  requireCheck(denied.status===403&&!denied.headers.get('access-control-allow-origin'),'foreign origin was not denied');
  const method=await request('GET',{Origin:origin});
  requireCheck(method.status===405,'unexpected method accepted');
  const guard=await request('POST',{Origin:origin,'Content-Type':'application/json'},{action:'mutate'});
  const e=(await guard.json()).error;
  requireCheck((guard.status===503&&e==='REPLAY_FIXTURES_NOT_CONFIGURED')||(guard.status===403&&e==='REPLAY_ACTION_DENIED'),'mutation protection failed');
  console.log('PASS: OPTIONS 204 exact CORS, foreign origin denied, GET denied, anonymous mutation denied');
  console.log('FIXTURE_READINESS: '+(guard.status===503?'NOT_CONFIGURED':'CONFIGURED'));
 }else if(process.argv[2]==='accounts'){
  const required=['PUBLIC_KEY','OWNER_IDENTIFIER','OWNER_PASSWORD','SELLER_IDENTIFIER','SELLER_PASSWORD'].map(x=>'GRILLAD_HOSTED_REPLAY_'+x);
  const missing=required.filter(k=>!process.env[k]?.trim());
  const blockers=[];
  if(missing.length){console.log('HOSTED_BLOCKER: CI_CONFIGURATION_MISSING ('+missing.length+'/5): '+missing.join(', '));blockers.push('CI_CONFIGURATION_MISSING');}
  const key=process.env.GRILLAD_HOSTED_REPLAY_PUBLIC_KEY??'';
  let publicKey=/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  if(!publicKey){try{const claims=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString());publicKey=claims.role==='anon'&&claims.ref==='idupfjbkwjcavyisxteo'}catch{}}
  if(!publicKey){blockers.push('PUBLIC_KEY_INVALID');console.log('HOSTED_BLOCKER: PUBLIC_KEY_INVALID');}
  else{
   try{
    const r=await fetch('https://idupfjbkwjcavyisxteo.supabase.co/auth/v1/settings',{headers:{apikey:key,...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{})},redirect:'error',signal:AbortSignal.timeout(15000)});
    const settings=await r.json().catch(()=>null);
    if(!r.ok||!settings||typeof settings.external!=='object'||settings.external===null){blockers.push('PUBLIC_AUTH_SETTINGS_UNVERIFIED');console.log('HOSTED_BLOCKER: PUBLIC_AUTH_SETTINGS_UNVERIFIED HTTP '+r.status);}
    else{console.log('PASS: FAMILLE-NAXA public key accepted by Auth settings');if(settings.external.email!==true){blockers.push('EMAIL_PASSWORD_PROVIDER_NOT_ENABLED');console.log('HOSTED_BLOCKER: EMAIL_PASSWORD_PROVIDER_NOT_ENABLED');}}
   }catch{blockers.push('PUBLIC_AUTH_SETTINGS_UNAVAILABLE');console.log('HOSTED_BLOCKER: PUBLIC_AUTH_SETTINGS_UNAVAILABLE');}
  }
  const owner=process.env.GRILLAD_HOSTED_REPLAY_OWNER_IDENTIFIER,seller=process.env.GRILLAD_HOSTED_REPLAY_SELLER_IDENTIFIER;
  if(owner&&seller&&(!/^gr-[0-9a-f]{20}$/i.test(owner)||!/^gr-[0-9a-f]{20}$/i.test(seller)||owner.toLowerCase()===seller.toLowerCase())){blockers.push('ACCOUNT_SCOPE_INVALID');console.log('HOSTED_BLOCKER: ACCOUNT_SCOPE_INVALID');}
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(process.env.GRILLAD_HOSTED_REPLAY_ANDROID_INSTALLATION??'')){blockers.push('ANDROID_FIXTURE_INSTALLATION_MISSING');console.log('HOSTED_BLOCKER: ANDROID_FIXTURE_INSTALLATION_MISSING');}
  // Check Edge independently even if the CI fixture secrets are absent.
  const response=await request('POST',{Origin:origin,'Content-Type':'application/json',...(publicKey?{apikey:key}:{})},{action:'mutate'});
  const readiness=await response.json();
  if(response.headers.get('x-grillad-replay-identity')!=='central-identifier-v1'){blockers.push('REPLAY_IDENTIFIER_GATEWAY_NOT_DEPLOYED');console.log('HOSTED_BLOCKER: REPLAY_IDENTIFIER_GATEWAY_NOT_DEPLOYED');}
  if(response.status===503&&readiness.error==='REPLAY_FIXTURES_NOT_CONFIGURED'){blockers.push('EDGE_FIXTURES_NOT_CONFIGURED');console.log('HOSTED_BLOCKER: EDGE_FIXTURES_NOT_CONFIGURED');}
  else requireCheck(response.status===403&&readiness.error==='REPLAY_ACTION_DENIED','hosted fixtures are not ready');
  requireCheck(blockers.length===0,'HOSTED_READINESS: '+blockers.join(', '));
  appendFileSync(process.env.GITHUB_ENV,'VITE_GRILLAD_API_URL='+endpoint+'\nVITE_GRILLAD_PUBLIC_KEY='+key+'\nVITE_GRILLAD_HOSTED_REPLAY=1\n');
  console.log('PASS: dedicated hosted Replay configuration present');
 }else throw Error('explicit guards/accounts phase required');
}catch(e){console.error('BLOCKED: '+(e instanceof Error?e.message:'Replay preflight failed'));process.exitCode=1;}
