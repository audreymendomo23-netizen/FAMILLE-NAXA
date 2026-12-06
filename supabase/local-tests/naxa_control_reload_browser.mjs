import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true});
const origin='http://127.0.0.1:4182';
try{
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
 let logins=0,checks=0,logouts=0,allowed=true;
 const token='e30.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture';
 const app='30000000-0000-4000-8000-000000000001';
 await page.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname;
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  let data={},status=200;
  if(p.endsWith('/token')){logins++;data={access_token:token};}
  else if(p.endsWith('/naxa_control_password_status'))data={state:'ready',mfa_required:false};
  else if(p.endsWith('/naxa_control_session_allowed')){checks++;data=allowed;}
  else if(p.endsWith('/naxa_control_dashboard'))data={role:'administrator',applications:[{id:app,display_name:'Fixture',code:'bootik',status:'active'}],accounts:[],organizations:[],decisions:[]};
  else if(p.endsWith('/logout'))logouts++;
  else status=403;
  await route.fulfill({status,headers,body:JSON.stringify(data)});
 });
 const enter=async()=>{await page.getByLabel('Identifiant').fill('admin@example.invalid');await page.getByLabel('Mot de passe',{exact:true}).fill('Synthetic-only-123');await page.getByRole('button',{name:'Se connecter',exact:true}).click();await page.getByRole('button',{name:'Déconnexion',exact:true}).waitFor()};
 const record=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('naxa-control.verified-session.v1')||'null'));
 await page.goto(origin+'/?workspace=staff');await enter();const first=await record();assert.ok(first?.expiresAt);
 await page.reload();await page.getByRole('button',{name:'Déconnexion',exact:true}).waitFor();assert.equal(logins,1);assert.equal(checks,1);assert.equal((await record()).expiresAt,first.expiresAt);
 await page.getByRole('button',{name:'Déconnexion',exact:true}).click();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();assert.equal(await record(),null);
 await page.reload();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();assert.equal(logins,1);
 await enter();allowed=false;await page.reload();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();assert.equal(await record(),null);
 allowed=true;await enter();await page.evaluate(()=>{const k='naxa-control.verified-session.v1',r=JSON.parse(sessionStorage.getItem(k));r.expiresAt=Date.now()-1;sessionStorage.setItem(k,JSON.stringify(r))});
 await page.reload();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();assert.equal(await record(),null);
 assert.equal(logins,3);assert.ok(logouts>=1);console.log('MY_NAXA_RELOAD_SESSION_BROWSER_PASS');
}finally{await browser.close()}
