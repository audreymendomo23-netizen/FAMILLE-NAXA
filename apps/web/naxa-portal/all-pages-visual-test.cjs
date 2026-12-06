const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.NAXA_PREVIEW_ORIGIN||'http://127.0.0.1:4173',lang=process.env.AUDIT_LANG||'fr';
const match=r=>lang==='fr'?!r.startsWith('/en/')&&!r.startsWith('/ar/'):r.startsWith('/'+lang+'/');
(async()=>{const browser=await chromium.launch({headless:true});fs.mkdirSync('browser-proof',{recursive:true});const report=[];try{
 const routes=JSON.parse(fs.readFileSync('dist/routes.json','utf8')).filter(match);assert.equal(routes.length,62);
 for(const width of [320,390,900,1440]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});let errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const route of routes){errors=[];const record={route,width,lang,errors};try{
 const response=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:20000});record.status=response.status();record.finalUrl=page.url();record.title=await page.title();
 const info=await page.evaluate(async()=>{const images=[...document.querySelectorAll('main img[src]')];const broken=[];for(const img of images){img.loading='eager';try{await img.decode();if(!img.naturalWidth)broken.push(img.getAttribute('src'));}catch{broken.push(img.getAttribute('src'));}}return {design:document.body.dataset.design,layout:document.body.dataset.layout,h1:document.querySelectorAll('main h1').length,overflow:document.documentElement.scrollWidth>innerWidth+1,header:getComputedStyle(document.querySelector('.site-header')).backgroundColor,footer:getComputedStyle(document.querySelector('.site-footer')).backgroundColor,broken};});Object.assign(record,info);
 const filename=route==='/'?'accueil':route.split('/').filter(Boolean).join('--');if(width===390||width===1440)await page.screenshot({path:'browser-proof/'+lang+'-'+width+'-'+filename+'.jpg',type:'jpeg',quality:86,fullPage:true,animations:'disabled',timeout:20000});
 record.ok=(new URL(record.finalUrl).origin===base)&&(record.status===200||(route.endsWith('404.html')&&record.status===404))&&record.design==='naxa-video'&&record.h1===1&&!record.overflow&&!record.broken.length&&record.header==='rgb(8, 8, 8)'&&record.footer==='rgb(8, 8, 8)'&&!record.errors.length;
 }catch(e){record.failure=e.message;record.ok=false;}report.push(record);
 fs.writeFileSync('browser-proof/all-pages-'+lang+'.json',JSON.stringify({origin:base,lang,expected:routes.length*4,report},null,2));
 }await page.close();}
 assert.equal(report.length,248);assert.deepEqual(report.filter(x=>!x.ok),[],'All-page route failures');console.log('ALL PAGES',lang,report.length,'route/viewport checks passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
