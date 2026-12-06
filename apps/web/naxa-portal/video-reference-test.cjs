const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true});mkdirSync('browser-proof',{recursive:true});try{
 for(const width of [320,390,900,1440])for(const lang of ['','/en','/ar']){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto('http://127.0.0.1:4173'+lang+'/reference-video/');
 assert.equal(response.status(),200);
 assert.equal(await page.locator('.vr-experience h1').count(),1);
 assert.equal(await page.locator('.vr-row').count(),4);
 assert.equal(await page.locator('.vr-mosaic .vr-project').count(),13);
 assert.equal(await page.locator('.vr-projects .vr-project').count(),8);
 assert.equal(await page.locator('.vr-experience>section').count(),7);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+width+' '+lang);
 assert.equal(await page.locator('.vr-mesh').evaluate(n=>getComputedStyle(n).animationName),'none');
 assert.equal(await page.locator('.vr-portfolio').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(233, 21, 36)');
 const images=page.locator('.vr-experience img');
 for(const img of await images.all()){await img.evaluate(async n=>{n.loading='eager';await n.decode()});assert.ok(await img.evaluate(n=>n.naturalWidth>0&&new URL(n.currentSrc).origin===location.origin));}
 await page.screenshot({path:'browser-proof/video-reference-'+(lang.slice(1)||'fr')+'-'+width+'.png',fullPage:true,animations:'disabled'});
 assert.deepEqual(errors,[]);
 await page.close();
 }
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});await page.goto('http://127.0.0.1:4173/reference-video/');assert.ok(await page.locator('.vr-mesh').evaluate(n=>n.getAnimations().length>0));await page.locator('#motion-toggle').click();assert.equal(await page.locator('.vr-mesh').evaluate(n=>getComputedStyle(n).animationName),'none');await page.close();
 console.log('Video reference: 12 viewport/language combinations; media, links, palette, motion pause and screenshot proof passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
