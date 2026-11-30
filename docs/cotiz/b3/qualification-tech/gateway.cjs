const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript');
const routes=require('./routes.json');
const source=fs.readFileSync('supabase/functions/cotiz-gateway/index.ts','utf8');const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const member='00000000-0000-4000-8000-000000000001',session='00000000-0000-4000-8000-000000000002',group='00000000-0000-4000-8000-000000000003',rid='00000000-0000-4000-8000-000000000004';
const token='fixture.'+Buffer.from(JSON.stringify({sub:member,session_id:session,aal:'aal1'})).toString('base64url')+'.fake';
const results=[];
async function test(name,op,enabled,validSession,expected,body={group_id:group},auth=true){
 let handler;const trace=[];const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-server',SUPABASE_ANON_KEY:'fixture-anon',COTIZ_ALLOWED_ORIGINS:'https://cotiz.example.invalid',COTIZ_TERMS_VERSION:'fixture-b3',COTIZ_B3_BUSINESS_APPROVED:enabled?'true':'false'};
 async function upstream(url,opts={}){let path=new URL(url).pathname;let payload=opts.body?JSON.parse(opts.body):null;trace.push({path,payload});let value;if(path==='/auth/v1/user')value={id:member,app_metadata:{application:'cotiz'}};else if(path.endsWith('/cz_b1_session_valid'))value=validSession;else if(path.includes('/cz_b3_'))value={state:'fixture_rpc'};else throw Error('Unexpected path '+path);return new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}})}
 vm.runInNewContext(js,{Deno:{env:{get:k=>env[k]},serve:f=>handler=f},Request,Response,Headers,fetch:upstream,crypto,TextEncoder,TextDecoder,Uint8Array,Array,JSON,atob});
 const headers={'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{})};
 const response=await handler(new Request('https://gateway.invalid',{method:'POST',headers,body:JSON.stringify({action:'b3_'+op,payload:body,request_id:rid})}));
 const result=await response.json();assert.equal(response.status,expected,name+': '+JSON.stringify(result));
 const b3=trace.filter(x=>x.path.includes('/cz_b3_'));
 if(expected===200){assert.equal(b3.length,1);assert.equal(b3[0].path,'/rest/v1/rpc/'+routes[op]);assert.deepEqual(b3[0].payload,{p_actor:member,p_session:session,p_action:op,p_payload:body,p_request:rid});}
 else assert.equal(b3.length,0);
 results.push({name,status:'PASS'});console.log('B3_GATEWAY_PASS',name);
}
(async()=>{for(const op of Object.keys(routes))await test('route_'+op,op,true,true,200);await test('disabled','meeting',false,true,403);await test('revoked','meeting',true,false,401);await test('unknown','unknown',true,true,400);await test('bad_group','meeting',true,true,400,{group_id:'invalid'});await test('no_auth','meeting',true,true,401,{group_id:group},false)})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.writeFileSync(process.env.B3_GATEWAY_RESULT||'b3-gateway-results.json',JSON.stringify(results,null,2)));
