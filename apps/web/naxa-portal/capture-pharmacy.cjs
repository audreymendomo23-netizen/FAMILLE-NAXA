'use strict';
// Editorial screenshot fixture only. All auth and database responses come from this loopback
// service; no deployed application, external account, real patient data, or secrets are accessed.
const {createServer}=require('node:http'),{spawn}=require('node:child_process'),{createRequire}=require('node:module');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),{createHash,createHmac}=require('node:crypto'),sharp=require('sharp');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const root=path.resolve(__dirname,'../../..'),app=path.join(root,'_capture/naxa'),out=path.join(__dirname,'pharmacy-capture-proof');
const origin='http://127.0.0.1:4175',fixture='http://127.0.0.1:59998',revision='9e5fa085b5e2ad0a7afe963d067740107e066552';
const uid='00000000-0000-4000-8000-000000000042',now=Math.floor(Date.now()/1000),email='demo@example.invalid';
const user={id:uid,aud:'authenticated',role:'authenticated',email,app_metadata:{provider:'email',providers:['email']},user_metadata:{},identities:[],created_at:'2026-01-01T00:00:00Z'};
const profile={id:uid,role:'client',actif:true,username:'Démo',first_name:'Démo',last_name:'NAXA',phone:'000000000',date_of_birth:'1990-01-01',age_verified:true,consent_accepted_at:'2026-01-01T00:00:00Z'};
const products=[{id:'00000000-0000-4000-8000-000000000101',nom:'Produit démo A',dosage:'',forme:'Comprimés',photo_url:null,fabricant:'Catalogue de démonstration',sur_ordonnance:false},{id:'00000000-0000-4000-8000-000000000102',nom:'Produit démo B',dosage:'',forme:'Comprimés',photo_url:null,fabricant:'Catalogue de démonstration',sur_ordonnance:false}];
const pharmacy={id:'00000000-0000-4000-8000-000000000111',nom:'Pharmacie démo',ville:'Douala',quartier:null,adresse:null,lat:null,lng:null,actif:true,de_garde:false,photo_url:null,photo_verified_at:null,horaires:null,stock_updated_at:null};
const tables={profiles:[profile],produits:products,pharmacies:[pharmacy],stocks:products.map((p,i)=>({produit_id:p.id,pharmacie_id:pharmacy.id,prix:1000+i*500,quantite:10,date_peremption:null,pharmacies:pharmacy})),suivi_profiles:[{preferred_name:'Démo',birth_year:null}]};
const jwtPart=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const tokenBody=jwtPart({alg:'HS256',typ:'JWT'})+'.'+jwtPart({sub:uid,aud:'authenticated',role:'authenticated',exp:now+3600,iat:now,email});
const token=tokenBody+'.'+createHmac('sha256','isolated-editorial-fixture-not-a-real-credential').update(tokenBody).digest('base64url');
const session={access_token:token,refresh_token:'local-fixture-refresh',token_type:'bearer',expires_in:3600,expires_at:now+3600,user};
const http=createServer(async(req,res)=>{
 const u=new URL(req.url,fixture),name=u.pathname.split('/').at(-1);
 res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Methods','GET,POST,HEAD,OPTIONS');res.setHeader('Access-Control-Allow-Headers','authorization,apikey,content-type,x-client-info,prefer,range,range-unit,accept-profile,content-profile,x-supabase-api-version');
 res.setHeader('Content-Type','application/json');res.setHeader('Content-Range','0-0/0');
 if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
 let value=[];
 if(u.pathname==='/auth/v1/token'&&req.method==='POST'){value=session;}
 else if(u.pathname==='/auth/v1/user'){value=user;}
 else if(u.pathname.startsWith('/rest/v1/rpc/')){value=name==='get_universe_public_status'?['pharmacie','suivi','parapharmacie','bebe-maman','examens','prestations'].map(slug=>({slug,enabled:true})):name==='suivi_is_enabled_user'?true:name==='naxa_business_function'?'client':name==='produits_populaires'?products.map(p=>({id:p.id})):[];}
 else if(u.pathname.startsWith('/rest/v1/')&&req.method==='GET'){value=tables[name]??[];if((req.headers.accept||'').includes('application/vnd.pgrst.object+json'))value=value[0]??null;}
 else{res.writeHead(404);res.end(JSON.stringify({message:'Unimplemented local fixture route'}));return}
 res.end(JSON.stringify(value));
});
const hash=b=>createHash('sha256').update(b).digest('hex');
(async()=>{
 await fs.mkdir(out,{recursive:true});await new Promise(resolve=>http.listen(59998,'127.0.0.1',resolve));
 const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:fixture,NEXT_PUBLIC_SUPABASE_ANON_KEY:'local-fixture-only',NEXT_TELEMETRY_DISABLED:'1'};
 // Official SSR cookie adapter, using normal password sign-in against the isolated test service.
 const {createServerClient}=createRequire(path.join(app,'package.json'))('@supabase/ssr');
 const jar=new Map();const sb=createServerClient(fixture,env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{cookies:{getAll:()=>Array.from(jar,([name,value])=>({name,value})),setAll:items=>items.forEach(({name,value})=>jar.set(name,value))}});
 const signIn=await sb.auth.signInWithPassword({email,password:'local-fixture-only'});assert.ok(signIn.data.session&&!signIn.error,'local fixture authentication failed');
 const server=spawn(process.execPath,[path.join(app,'node_modules/next/dist/bin/next'),'dev','--hostname','127.0.0.1','--port','4175'],{cwd:app,env,stdio:['ignore','pipe','pipe']});
 server.stdout.on('data',d=>process.stdout.write(d));server.stderr.on('data',d=>process.stderr.write(d));
 let browser;const report=[];
 try{
  for(let i=0;i<90;i++){try{const r=await fetch(origin+'/',{signal:AbortSignal.timeout(5000)});if(r.ok)break}catch{}await new Promise(r=>setTimeout(r,1000));}
  browser=await chromium.launch();
  for(const spec of [{id:'naxa-client-home',route:'/client',viewport:{width:390,height:844},scale:3,heading:/Bonjour|Bonsoir/,check:'Les plus recherchés',device:'android'},{id:'naxa-connected-devices',route:'/suivi',viewport:{width:1920,height:1080},scale:1,heading:/Mon suivi santé/,check:'Appareils',device:'desktop'},{id:'naxa-client-purchases',route:'/client?onglet=achats',viewport:{width:820,height:1180},scale:1,heading:/Mes opérations/,check:'Votre parcours',device:'tablet'}]){
   let context;
   try{
    context=await browser.newContext({viewport:spec.viewport,deviceScaleFactor:spec.scale,locale:'fr-FR',timezoneId:'Africa/Douala',reducedMotion:'no-preference',serviceWorkers:'block'});
    await context.addCookies([{name:'naxa-age-status-v2',value:'adult',url:origin},...Array.from(jar,([name,value])=>({name,value,url:origin}))]);
    await context.addInitScript(()=>{localStorage.setItem('naxa-langue','fr');localStorage.setItem('naxa-theme-night-v1','day');localStorage.setItem('naxa-home-age-declaration-v1',JSON.stringify({confirmed:true,at:Date.now()}));});
    await context.route('**/*',route=>{const u=new URL(route.request().url());return [origin,fixture].includes(u.origin)?route.continue():route.abort();});
    const page=await context.newPage();const response=await page.goto(origin+spec.route,{waitUntil:'domcontentloaded',timeout:120000});assert.ok(response?.ok());assert.equal(new URL(page.url()).pathname,new URL(spec.route,origin).pathname);
    await page.getByRole('heading',{name:spec.heading}).first().waitFor({timeout:120000});
    await page.getByText(spec.check,{exact:true}).first().waitFor({timeout:60000});
    await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(5500);await page.evaluate(()=>window.scrollTo(0,0));
    if(spec.id==='naxa-client-home'){const hero=page.locator('section[aria-label="Accueil et recherche de médicaments"]');await hero.waitFor();const bounds=await hero.boundingBox();assert.ok(bounds&&bounds.x>=-2&&bounds.x+bounds.width<=spec.viewport.width+2,'Client home hero is horizontally clipped; do not publish');}
    assert.equal(new URL(page.url()).pathname,new URL(spec.route,origin).pathname);
    if(spec.id==='naxa-connected-devices'){await page.getByRole('button',{name:'Explorer les appareils',exact:true}).click();await page.waitForTimeout(400);}
    const png=await page.screenshot({path:path.join(out,spec.id+'.png'),animations:'disabled',fullPage:false});
    const dim=await sharp(png).metadata();assert.equal(dim.width,spec.viewport.width*spec.scale);assert.equal(dim.height,spec.viewport.height*spec.scale);
    const stats=await sharp(png).stats();assert.ok(stats.channels.some(c=>c.stdev>10),'blank screenshot');
    let webp;for(const quality of [90,86,82,78,74,70,66]){const data=await sharp(png).webp({quality,effort:5}).toBuffer();if(data.length<=240000){webp={data,quality};break;}}
    assert.ok(webp,'image transfer budget exceeded');await fs.writeFile(path.join(out,spec.id+'.webp'),webp.data);
    report.push({id:spec.id,status:'candidate',route:spec.route,device:spec.device,slug:'naxa',sourceRepo:'audreymendomo23-netizen/NAXA',revision,fixture:true,width:dim.width,height:dim.height,originalSha256:hash(png),sha256:hash(webp.data),originalBytes:png.length,bytes:webp.data.length,quality:webp.quality});
   }catch(e){report.push({id:spec.id,status:'blocked',reason:String(e.message).slice(0,500)});}finally{await context?.close();}
  }
 }finally{await browser?.close();server.kill();http.close();await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}
 assert.equal(report.filter(x=>x.status==='candidate').length,3,'three distinct screenshots must be captured');
})().catch(e=>{console.error(e.message);http.close();process.exitCode=1});
