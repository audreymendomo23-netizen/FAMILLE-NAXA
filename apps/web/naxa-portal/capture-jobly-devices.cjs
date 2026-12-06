// Real application UI in disposable, network-isolated test contexts; never authenticate against production.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE),sharp=require('sharp');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),out=path.join(__dirname,'jobly-device-proof');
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
 const jobs=['Chargé de clientèle','Développeur web','Assistant comptable','Responsable commercial','Technicien maintenance','Assistant ressources humaines'].map((title,i)=>({id:'demo-'+i,source:'recruiter',countryCode:'CM',title,description:'Offre de démonstration — données fictives destinées à illustrer l’interface.',location:i%2?'Yaoundé':'Douala',contractType:i%2?'CDD':'CDI',remoteMode:'Sur site',company:{id:null,name:'Entreprise démo '+(i+1),logoUrl:jobOrigin+'/demo-logo/'+i+'.svg',description:'Entreprise fictive de démonstration',website:null,verified:false},matchPercent:95-i*4,publishedAt:new Date(now).toISOString(),expirationAt:new Date(now+30*86400000).toISOString(),deadline:new Date(now+30*86400000).toISOString(),offerStatus:'ACTIVE',applicationReady:false,sourceUrl:null,applicationProfile:{},visualUrl:null,visualSource:null}));
 let feedSeen=false;
 const palette=['#163c78','#007f78','#893969','#b76a12','#3f634e','#5350a6'];
 const logos=jobs.map((j,i)=>'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="18" fill="'+palette[i]+'"/><path d="M19 58 L48 16 L77 58 L48 80 Z" fill="none" stroke="#fff" stroke-width="7"/><circle cx="48" cy="48" r="'+(7+i)+'" fill="#fff"/></svg>');
 await context.route('**/*',async route=>{
 const u=new URL(route.request().url()),method=route.request().method();
 if(u.origin===jobOrigin&&u.pathname.startsWith('/demo-logo/')){const i=Number(u.pathname.split('/').at(-1).split('.')[0]);return route.fulfill({contentType:'image/svg+xml',body:logos[i]||logos[0]});}
 if(u.origin===jobOrigin&&u.pathname==='/api/company-logo'){const i=jobs.findIndex(j=>j.company.name===u.searchParams.get('name'));return route.fulfill({json:{logoUrl:jobs[Math.max(0,i)].company.logoUrl}});}
 if(u.origin===jobOrigin&&u.pathname.startsWith('/api/jobs/demo-')){const j=jobs.find(x=>x.id===u.pathname.split('/').at(-1));return route.fulfill({json:{job:j}});}
 if(u.origin===jobOrigin&&u.pathname==='/api/jobs'&&method==='GET'){feedSeen=true;return route.fulfill({json:{jobs,totalAvailable:jobs.length,matchingCount:jobs.length,hasMore:false,market:{scope:'local',countryCode:'CM',countryName:'Cameroun',userCountryCode:'CM'}}});}
 if(u.origin===jobOrigin&&u.pathname==='/api/applications'&&method==='GET')return route.fulfill({json:{applications:[]}});
 if(u.origin===jobOrigin&&u.pathname==='/api/applications/bulk-check'&&method==='POST')return route.fulfill({json:{bulkApplicationLimit:1}});
 if(u.origin===jobOrigin&&u.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{message:'Fixture isolée'}});
 if(u.origin==='http://127.0.0.1:59999'&&u.pathname==='/auth/v1/user'&&method==='GET')return route.fulfill({json:user});
 if(u.origin!==jobOrigin||!['GET','HEAD'].includes(method))return route.abort();
 return route.continue();});

 const report=[];
 for(const spec of [{id:'jobly-offers-desktop',device:'desktop',route:'/jobs',viewport:{width:1920,height:1080},scale:1,title:'Offres'},{id:'jobly-offer-tablet',device:'tablet',route:'/jobs/demo-0?source=recruiter',viewport:{width:820,height:1180},scale:1,title:'Chargé de clientèle'},{id:'jobly-applications-android',device:'android',route:'/candidatures',viewport:{width:390,height:844},scale:3,title:'Mes candidatures'}]){
 try{
 await page.setViewportSize(spec.viewport);
 const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setDeviceMetricsOverride',{width:spec.viewport.width,height:spec.viewport.height,deviceScaleFactor:spec.scale,mobile:spec.device==='android'});
 const response=await page.goto(jobOrigin+spec.route,{waitUntil:'domcontentloaded',timeout:120000});assert.ok(response?.ok());assert.equal(new URL(page.url()).pathname,new URL(spec.route,jobOrigin).pathname);
 await page.getByRole('heading',{name:spec.title,exact:true}).first().waitFor({timeout:120000});
 if(spec.device==='desktop'){
 await page.getByText('Chargé de clientèle',{exact:true}).first().waitFor({timeout:30000});assert.ok(feedSeen);
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('img[alt^="Logo de"]')).filter(i=>i.complete&&i.naturalWidth>0&&i.getBoundingClientRect().width>0&&i.getBoundingClientRect().top<innerHeight).length>=2,{},{timeout:30000});
 }
 if(spec.device==='tablet')await page.waitForFunction(()=>Array.from(document.querySelectorAll('img[alt^="Logo de"]')).some(i=>i.complete&&i.naturalWidth>0),{},{timeout:30000});
 await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1800);
 const png=await page.screenshot({path:path.join(out,spec.id+'.png'),animations:'disabled',fullPage:false,scale:'device'});
 const dim=await sharp(png).metadata();assert.equal(dim.width,spec.viewport.width*spec.scale);assert.equal(dim.height,spec.viewport.height*spec.scale);
 let data,quality;for(const q of [90,86,82,78,74,70,66]){const d=await sharp(png).webp({quality:q}).toBuffer();if(d.length<=240000){data=d;quality=q;break;}}assert.ok(data);fs.writeFileSync(path.join(out,spec.id+'.webp'),data);
 report.push({id:spec.id,status:'candidate',device:spec.device,slug:'jobly',sourceRepo:'kenzimayaka-glitch/Jobly',route:spec.route,revision:jobRevision,fixture:true,width:dim.width,height:dim.height,sha256:sha(data),originalSha256:sha(png),bytes:data.length,originalBytes:png.length,quality});
 }catch(e){report.push({id:spec.id,status:'blocked',reason:String(e.message).slice(0,400)});}
 }
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));assert.equal(report.filter(x=>x.status==='candidate').length,3);
 }finally{await browser.close();}
}
jobly().catch(e=>{console.error(e.message);process.exitCode=1});
