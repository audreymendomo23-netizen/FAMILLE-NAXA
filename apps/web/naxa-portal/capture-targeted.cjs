// Real application UI in disposable, network-isolated test contexts; never authenticate against production.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE),sharp=require('sharp');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),out=path.join(__dirname,'targeted-capture-proof');
fs.mkdirSync(path.join(out,'native-originals'),{recursive:true});fs.mkdirSync(path.join(out,'interface-captures'),{recursive:true});
const size={width:1920,height:1080},images={},report=[];
const sha=b=>createHash('sha256').update(b).digest('hex');
const jobRevision='008e5a783f128bc056db7421debd553646254f8f',ownerRevision='9c70533242d307bcc0410a382eb424f375bc7c2b';
const jobOrigin='http://127.0.0.1:4174';
async function jobly(){
 const browser=await chromium.launch({headless:true});
 try{
 const context=await browser.newContext({viewport:size,deviceScaleFactor:1,locale:'fr-FR',reducedMotion:'reduce',serviceWorkers:'block'});
 const page=await context.newPage();
 const now=Date.now(),user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date(now).toISOString()};
 const token=[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:user.id,aud:'authenticated',exp:Math.floor(now/1000)+3600,role:'authenticated'})).toString('base64url'),'fixture-only'].join('.');
 await context.addInitScript(({user,token,expires})=>{localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:token,refresh_token:'fixture-only',token_type:'bearer',expires_at:expires,expires_in:3600,user}));localStorage.setItem('jobly:theme-mode','light');},{user,token,expires:Math.floor(now/1000)+3600});
 const jobs=['Chargé de clientèle','Développeur web','Assistant comptable','Responsable commercial','Technicien maintenance','Assistant ressources humaines'].map((title,i)=>({id:'demo-'+i,source:'recruiter',countryCode:'CM',title,description:'Offre de démonstration — données fictives destinées à illustrer l’interface.',location:i%2?'Yaoundé':'Douala',contractType:i%2?'CDD':'CDI',remoteMode:'Sur site',company:{id:null,name:'Entreprise démo '+(i+1),logoUrl:null,description:null,website:null,verified:false},matchPercent:95-i*4,publishedAt:new Date(now).toISOString(),expirationAt:new Date(now+30*86400000).toISOString(),deadline:new Date(now+30*86400000).toISOString(),offerStatus:'ACTIVE',applicationReady:false,sourceUrl:null,applicationProfile:{},visualUrl:null,visualSource:null}));
 let feedSeen=false;
 await context.route('**/*',async route=>{
 const u=new URL(route.request().url()),method=route.request().method();
 if(u.origin===jobOrigin&&u.pathname==='/api/jobs'&&method==='GET'){feedSeen=true;return route.fulfill({json:{jobs,totalAvailable:jobs.length,matchingCount:jobs.length,hasMore:false,market:{scope:'local',countryCode:'CM',countryName:'Cameroun',userCountryCode:'CM'}}});}
 if(u.origin===jobOrigin&&u.pathname==='/api/applications'&&method==='GET')return route.fulfill({json:{applications:[]}});
 if(u.origin===jobOrigin&&u.pathname==='/api/applications/bulk-check'&&method==='POST')return route.fulfill({json:{bulkApplicationLimit:1}});
 if(u.origin===jobOrigin&&u.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{message:'Fixture isolée'}});
 if(u.origin==='http://127.0.0.1:59999'&&u.pathname==='/auth/v1/user'&&method==='GET')return route.fulfill({json:user});
 if(u.origin!==jobOrigin||!['GET','HEAD'].includes(method))return route.abort();
 return route.continue();});
 const response=await page.goto(jobOrigin+'/jobs',{waitUntil:'domcontentloaded',timeout:120000});assert.ok(response?.ok());
 await page.getByRole('heading',{name:'Offres',exact:true}).waitFor({timeout:120000});
 await page.getByText('Chargé de clientèle',{exact:true}).first().waitFor({timeout:30000});
 assert.equal(new URL(page.url()).pathname,'/jobs');assert.ok(feedSeen);
 await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1000);
 assert.equal(await page.locator('nextjs-portal button:visible').count(),0,'No visible developer controls');
 assert.equal(await page.getByText(/Unhandled Runtime Error|Build Error|Application error:/i).filter({visible:true}).count(),0,'No visible runtime error');
 await page.screenshot({path:path.join(out,'native-originals','jobly.png'),animations:'disabled',fullPage:false});
 }finally{await browser.close();}
}
function loyable(){
 const checkout=path.join(root,'_capture','loyable'),original=path.join(checkout,'docs/loyable/qualification/n1-browser.mjs'),runner=path.join(path.dirname(original),'portal-owner-capture.mjs');
 const code=fs.readFileSync(original,'utf8'),boundary=code.indexOf(' await page.addInitScript(');
 assert.ok(boundary>0,'Existing real owner fixture unavailable');
 let prefix=code.slice(0,boundary).replace('viewport:{width:360,height:780}','viewport:{width:1920,height:1080},deviceScaleFactor:1,reducedMotion:"reduce"');
 assert.ok(prefix.includes('viewport:{width:1920,height:1080}'));
 // Page-scoped existing fixture responses take precedence over this fail-closed context route.
 const tail=`
 await context.route("**/*",route=>{const u=new URL(route.request().url());return u.origin==="http://127.0.0.1:4173"&&["GET","HEAD"].includes(route.request().method())?route.continue():route.abort();});
 await page.goto("http://127.0.0.1:4173/",{waitUntil:"domcontentloaded",timeout:30000});
 await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor({timeout:20000});
 await page.getByLabel("Identifiant LOYABLE").fill("LY-TEST01");
 await page.getByLabel("Mot de passe",{exact:true}).fill("fixture-only");
 await page.getByRole("button",{name:"Se connecter",exact:true}).click();
 await page.getByRole("heading",{name:"Sécurise ton compte"}).waitFor({timeout:15000});
 await page.getByLabel("Mot de passe temporaire / actuel").fill("fixture-only");
 await page.getByLabel("Nouveau mot de passe (10 caractères minimum)",{exact:true}).fill("new-fixture-only");
 await page.getByLabel("Confirmer le nouveau mot de passe").fill("new-fixture-only");
 await page.getByRole("button",{name:"Enregistrer le nouveau mot de passe"}).click();
 await page.getByRole("heading",{name:"Espace propriétaire"}).waitFor({timeout:20000});
 await page.locator(".owner-rent-copy strong").getByText(/30\\s*000\\s*FCFA/).waitFor({timeout:20000});
 await page.locator(".ok-board").getByRole("heading",{name:"Loyers",exact:true}).waitFor();
 assert.equal(await page.locator(".ok-nav").getByRole("link",{name:"Tableau de bord"}).getAttribute("aria-current"),"page");
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForTimeout(1000);
 await page.screenshot({path:process.env.PORTAL_OWNER_CAPTURE_OUTPUT,animations:"disabled",fullPage:false});
 }finally{await browser.close();}
`;
 fs.writeFileSync(runner,prefix+tail);
 try{const r=spawnSync(process.execPath,[runner],{cwd:checkout,stdio:'inherit',timeout:120000,env:{...process.env,PORTAL_OWNER_CAPTURE_OUTPUT:path.join(out,'native-originals','loyable.png')}});if(r.status!==0)throw Error('Existing owner UI fixture capture failed');}finally{fs.rmSync(runner,{force:true});}
}
async function encode(slug,revision,source,view){
 const png=fs.readFileSync(path.join(out,'native-originals',slug+'.png')),meta=await sharp(png).metadata();assert.equal(meta.format,'png');assert.deepEqual([meta.width,meta.height],[1920,1080]);
 const stats=await sharp(png).stats();assert.ok(!stats.channels.slice(0,3).every(x=>x.stdev<5),'blank screenshot');
 let data,quality;for(const q of [90,86,82,78,74,70,66]){const d=await sharp(png).webp({quality:q,effort:6,smartSubsample:true}).toBuffer();if(d.length<=240000){data=d;quality=q;break;}}assert.ok(data,'byte budget exceeded');
 const webp=await sharp(data).metadata();assert.deepEqual([webp.width,webp.height],[1920,1080]);
 fs.writeFileSync(path.join(out,'interface-captures',slug+'.webp'),data);
 images[slug]={file:'media/interface-captures/'+slug+'.webp',kind:'local-preview',fixture:true,view,source,revision,sha256:sha(data),originalSha256:sha(png),originalBytes:png.length,captureResolution:'native',quality,bytes:data.length,width:1920,height:1080};report.push({slug,status:'candidate',view});
}
(async()=>{for(const [slug,fn,rev,source,view] of [['jobly',jobly,jobRevision,'kenzimayaka-glitch/Jobly/app/jobs/page.tsx','offers'],['loyable',loyable,ownerRevision,'FAMILLE-NAXA/apps/web/loyable (dashboard propriétaire)','owner-dashboard']]){try{await fn();await encode(slug,rev,source,view);}catch(e){report.push({slug,status:'blocked',reason:String(e.message).slice(0,300)});}}
 fs.writeFileSync(path.join(out,'interface-captures','manifest.json'),JSON.stringify({schema:1,images},null,2)+'\n');fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({schema:1,report},null,2)+'\n');console.log(JSON.stringify(report));if(Object.keys(images).length!==2)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
