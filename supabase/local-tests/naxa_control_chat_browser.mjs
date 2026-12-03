// Isolated PostgreSQL, actual browser builds and gateway code. HTTP-to-SQL and Auth
// are test adapters; this is NOT a production Supabase or Cloudflare smoke.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {handleChat} from '../../.portal-qualification/apps/web/naxa-portal/functions/api/livechat.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE);
const uid='10000000-0000-4000-8000-000000000099',sid='20000000-0000-4000-8000-000000000099';
const factor='30000000-0000-4000-8000-000000000099';
const quote=v=>v==null?'null':"'"+String(v).replaceAll("'","''")+"'";
function sql(q){return execFileSync('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
sql("insert into auth.users(id) values("+quote(uid)+");insert into auth.sessions(id,user_id) values("+quote(sid)+","+quote(uid)+");insert into naxa_control_private.operators(user_id,role_code) values("+quote(uid)+",'support');");
function rpc(name,b,role,aal='aal2'){
 let args;
 if(name==='naxa_control_chat_rate_take')args=[b.p_key,b.p_action];
 else if(name==='naxa_control_chat_visitor')args=[b.p_action,b.p_thread,b.p_token,b.p_product,b.p_message,b.p_body];
 else if(name==='naxa_control_chat_agent')args=[b.p_action,b.p_thread,b.p_message,b.p_body];
 else if(name==='naxa_control_dashboard')args=[b.p_app];
 else if(['naxa_control_session_allowed','naxa_control_mfa_enrollment_allowed','naxa_control_profile_get'].includes(name))args=[];
 else throw Error('unexpected RPC');
 const claims=JSON.stringify({aal,session_id:sid});
 const auth=role==='authenticated'?"set local request.jwt.claim.sub="+quote(uid)+";set local request.jwt.claims="+quote(claims)+";":"";
 return JSON.parse(sql("begin;set local role "+role+";"+auth+"select to_json(public."+name+"("+args.map(quote).join(',')+"));commit;"));
}
const env={NAXA_CHAT_ENABLED:'1',NAXA_CHAT_SERVICE_KEY:'sb_secret_local_fixture',NAXA_CHAT_RATE_SECRET:'fixture-secret-not-used-in-production-12345'};
const browser=await chromium.launch({headless:true});try{
 const customer=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),agent=await browser.newContext({serviceWorkers:'block'});
 const cp=await customer.newPage(),ap=await agent.newPage();
 await cp.route('**/api/livechat',async route=>{
  const req=route.request(),headers={...await req.allHeaders(),'CF-Connecting-IP':'192.0.2.10'};
  const response=await handleChat(new Request(req.url(),{method:req.method(),headers,...(req.method()==='POST'?{body:req.postData()}: {})}),env,async(url,init)=>{
   try{return Response.json(rpc(new URL(url).pathname.split('/').at(-1),JSON.parse(init.body),'service_role'));}catch{return new Response(null,{status:403});}
  });
  await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
 });
 await ap.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname;
  const headers={'access-control-allow-origin':'http://127.0.0.1:4174','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  let data,status=200;try{
   if(p.endsWith('/token'))data={access_token:'fixture-aal1'};
   else if(p.endsWith('/user'))data={factors:[{factor_type:'totp',status:'verified',id:factor}]};
   else if(p.endsWith('/challenge'))data={id:factor};
   else if(p.endsWith('/verify'))data={access_token:'fixture-aal2'};
   else if(p.endsWith('/logout'))data={};
   else if(p.includes('/rest/v1/rpc/')){const name=p.split('/').at(-1),aal=name==='naxa_control_mfa_enrollment_allowed'?'aal1':'aal2';if((await req.allHeaders()).authorization!=='Bearer fixture-'+aal)throw Error('denied');data=rpc(name,req.postDataJSON(),'authenticated',aal);}
   else throw Error('unknown');
  }catch(e){status=403;data={error:'denied'};console.error(String(e));}
  await route.fulfill({status,headers,body:JSON.stringify(data)});
 });
 await cp.goto('http://127.0.0.1:4173/');await cp.locator('#chat-launch').click();await cp.getByRole('button',{name:'Envoyer',exact:true}).waitFor();
 await cp.locator('#chat-product').selectOption('zipple');await cp.locator('#chat-message').fill('Bonjour, besoin d’aide ZIPPLE');await cp.getByRole('button',{name:'Envoyer',exact:true}).click();
 await cp.getByText('Message enregistré. Un agent pourra vous répondre ici.',{exact:true}).waitFor();
 await ap.goto('http://127.0.0.1:4174/');await ap.getByLabel('Identifiant').fill('fixture@example.invalid');await ap.getByLabel('Mot de passe',{exact:true}).fill('test-only-password');await ap.getByRole('button',{name:'Afficher le mot de passe'}).click();assert.equal(await ap.getByLabel('Mot de passe',{exact:true}).getAttribute('type'),'text');await ap.getByRole('button',{name:'Masquer le mot de passe'}).click();assert.equal(await ap.getByLabel('Mot de passe',{exact:true}).getAttribute('type'),'password');await ap.getByRole('button',{name:'Se connecter'}).click();
 await ap.getByLabel('Code de sécurité').fill('123456');await ap.getByRole('button',{name:'Vérifier'}).click();
 await ap.getByRole('button',{name:'Livechat',exact:true}).click();await ap.getByRole('button',{name:/ZIPPLE —/}).click();
 await ap.getByText('Bonjour, besoin d’aide ZIPPLE',{exact:true}).waitFor();await ap.getByLabel('Réponse').fill('Bonjour, support central NAXA à votre écoute');await ap.getByRole('button',{name:'Envoyer',exact:true}).click();
 await ap.getByText('Bonjour, support central NAXA à votre écoute',{exact:true}).waitFor();
 await cp.getByText('Bonjour, support central NAXA à votre écoute',{exact:true}).waitFor({timeout:20000});
 assert.equal(await cp.locator('#chat-transcript li').count(),2);
 await cp.reload();await cp.locator('#chat-launch').click();await cp.getByText('Bonjour, support central NAXA à votre écoute',{exact:true}).waitFor({timeout:20000});
 assert.equal(await cp.locator('#chat-transcript li').count(),2);
 const persisted=sql("select count(*) from naxa_control_private.chat_messages where body in ('Bonjour, besoin d’aide ZIPPLE','Bonjour, support central NAXA à votre écoute');");assert.equal(persisted,'2');
 console.log('E2E: visitor widget -> actual private PostgreSQL -> support UI -> visitor reply -> reload persistence, passed. Auth/HTTP adapters only.');
}finally{await browser.close();}
