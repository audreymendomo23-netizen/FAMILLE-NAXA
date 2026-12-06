// Reuse the tested LOYABLE owner fixture in a disposable checkout; no live user or backend access.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{createRequire}=require('node:module'),assert=require('node:assert/strict');
const root=process.cwd(),app=path.join(root,'_capture','loyable'),out=path.join(root,'loyable-device-proof'),sharp=createRequire(path.join(root,'apps/web/naxa-portal/package.json'))('sharp');
const original=path.join(app,'docs/loyable/qualification/n1-browser.mjs'),runner=path.join(path.dirname(original),'portal-device-capture.mjs');
const source=fs.readFileSync(original,'utf8'),boundary=source.indexOf(' await page.addInitScript(');assert.ok(boundary>0);
const hash=b=>createHash('sha256').update(b).digest('hex');fs.mkdirSync(out,{recursive:true});
const revision='9c70533242d307bcc0410a382eb424f375bc7c2b';
(async()=>{
const report=[];
for(const spec of [{id:'loyable-housing-tablet',device:'tablet',width:820,height:1180,scale:1,label:'Patrimoine',exact:false,route:'/#loyable-housing'},{id:'loyable-tenants-android',device:'android',width:390,height:844,scale:3,label:'Locataires',exact:true,route:'/#loyable-tenants'}]){
 try{
 const prefix=source.slice(0,boundary).replace('viewport:{width:360,height:780},serviceWorkers:"block"','viewport:{width:'+spec.width+',height:'+spec.height+'},deviceScaleFactor:'+spec.scale+',reducedMotion:"reduce",serviceWorkers:"block"');
 assert.ok(prefix.includes('deviceScaleFactor:'+spec.scale));
 const tail='\n'+
 ' await context.route("**/*",route=>{const u=new URL(route.request().url());return u.origin==="http://127.0.0.1:4173"&&["GET","HEAD"].includes(route.request().method())?route.continue():route.abort();});\n'+
 ' await page.goto("http://127.0.0.1:4173/",{waitUntil:"domcontentloaded",timeout:30000});\n'+
 ' await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor({timeout:20000});\n'+
 ' await page.getByLabel("Identifiant LOYABLE").fill("LY-TEST01");\n'+
 ' await page.getByLabel("Mot de passe",{exact:true}).fill("fixture-only");\n'+
 ' await page.getByRole("button",{name:"Se connecter",exact:true}).click();\n'+
 ' await page.getByRole("heading",{name:"Sécurise ton compte"}).waitFor({timeout:15000});\n'+
 ' await page.getByLabel("Mot de passe temporaire / actuel").fill("fixture-only");\n'+
 ' await page.getByLabel("Nouveau mot de passe (10 caractères minimum)",{exact:true}).fill("new-fixture-only");\n'+
 ' await page.getByLabel("Confirmer le nouveau mot de passe").fill("new-fixture-only");\n'+
 ' await page.getByRole("button",{name:"Enregistrer le nouveau mot de passe"}).click();\n'+
 ' await page.getByRole("heading",{name:"Espace propriétaire"}).waitFor({timeout:20000});\n'+
 ' await page.locator(".owner-rent-copy strong").getByText(/30\\s*000\\s*FCFA/).waitFor({timeout:20000});\n'+
 ' const nav=page.locator(".ok-nav");const link=nav.getByRole("link",{name:'+JSON.stringify(spec.label)+',exact:'+spec.exact+',includeHidden:true});\n'+
 ' if(!await link.isVisible())await nav.getByRole("button",{name:"Plus",exact:true}).click();await link.click();\n'+
 ' await page.locator(\'.ok-content[data-owner-route="'+spec.route.split('#')[1]+'"]\').waitFor({timeout:20000});\n'+
 (spec.device==='tablet'?' await page.locator(".ok-board").getByRole("heading",{name:"Logements",exact:true}).waitFor();\n':' await page.getByRole("region",{name:"Fiches locataires",exact:true}).waitFor();\n')+
 ' await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1200);await page.evaluate(()=>window.scrollTo(0,0));\n'+
 ' await page.screenshot({path:process.env.PORTAL_OWNER_CAPTURE_OUTPUT,animations:"disabled",fullPage:false});\n'+
 ' }finally{await browser.close();}\n';
 fs.writeFileSync(runner,prefix+tail);
 const pngPath=path.join(out,spec.id+'.png');const result=spawnSync(process.execPath,[runner],{cwd:app,stdio:'inherit',timeout:180000,env:{...process.env,PORTAL_OWNER_CAPTURE_OUTPUT:pngPath}});
 assert.equal(result.status,0,'owner fixture screenshot failed');
 const png=fs.readFileSync(pngPath),m=await sharp(png).metadata();assert.deepEqual([m.width,m.height],[spec.width*spec.scale,spec.height*spec.scale]);
 let webp,quality;for(const q of [90,86,82,78,74,70,66]){const bytes=await sharp(png).webp({quality:q,effort:6}).toBuffer();if(bytes.length<=240000){webp=bytes;quality=q;break;}}assert.ok(webp);
 fs.writeFileSync(path.join(out,spec.id+'.webp'),webp);
 report.push({id:spec.id,status:'candidate',device:spec.device,slug:'loyable',sourceRepo:'audreymendomo23-netizen/FAMILLE-NAXA',route:spec.route,revision,fixture:true,width:m.width,height:m.height,sha256:hash(webp),originalSha256:hash(png),bytes:webp.length,originalBytes:png.length,quality});
 }catch(e){report.push({id:spec.id,status:'blocked',reason:String(e.message).slice(0,400)});}finally{fs.rmSync(runner,{force:true});}
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));assert.equal(report.filter(a=>a.status==='candidate').length,2);
})().catch(e=>{console.error(e);process.exitCode=1;});
