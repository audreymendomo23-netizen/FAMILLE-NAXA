// The previous Replay project is paused; use only the dedicated fail-closed gateway.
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
  const required=['PUBLIC_KEY','OWNER_PHONE','OWNER_PASSWORD','SELLER_PHONE','SELLER_PASSWORD'].map(x=>'GRILLAD_HOSTED_REPLAY_'+x);
  const missing=required.filter(k=>!process.env[k]?.trim());
  if(missing.length){console.log('HOSTED_BLOCKER: CI_CONFIGURATION_MISSING ('+missing.length+'/5)');throw Error('missing dedicated configuration names: '+missing.join(', '));}
  const key=process.env.GRILLAD_HOSTED_REPLAY_PUBLIC_KEY;
  let publicKey=key.startsWith('sb_publishable_');
  if(!publicKey){try{const claims=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString());publicKey=claims.role==='anon'&&claims.ref==='idupfjbkwjcavyisxteo'}catch{}}
  requireCheck(publicKey,'invalid dedicated public key');
  const owner=process.env.GRILLAD_HOSTED_REPLAY_OWNER_PHONE,seller=process.env.GRILLAD_HOSTED_REPLAY_SELLER_PHONE;
  requireCheck(/^\+[1-9]\d{7,14}$/.test(owner)&&/^\+[1-9]\d{7,14}$/.test(seller)&&owner!==seller,'two distinct dedicated accounts required');
  const response=await request('POST',{Origin:origin,'Content-Type':'application/json',apikey:key},{action:'mutate'});
  const readiness=await response.json();
  if(response.status===503&&readiness.error==='REPLAY_FIXTURES_NOT_CONFIGURED')throw Error('HOSTED_BLOCKER: EDGE_FIXTURES_NOT_CONFIGURED');
  requireCheck(response.status===403&&readiness.error==='REPLAY_ACTION_DENIED','hosted fixtures are not ready');
  appendFileSync(process.env.GITHUB_ENV,'VITE_GRILLAD_API_URL='+endpoint+'\nVITE_GRILLAD_PUBLIC_KEY='+key+'\nVITE_GRILLAD_HOSTED_REPLAY=1\n');
  console.log('PASS: dedicated hosted Replay configuration present');
 }else throw Error('explicit guards/accounts phase required');
}catch(e){console.error('BLOCKED: '+(e instanceof Error?e.message:'Replay preflight failed'));process.exitCode=1;}
