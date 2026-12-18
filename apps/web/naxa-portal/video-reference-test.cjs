const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const assert=require('node:assert/strict');
const {inspectMedia}=require('./media-audit.cjs');
const origin=process.env.NAXA_PREVIEW_ORIGIN||'http://127.0.0.1:4173';
const {mkdirSync,readFileSync,writeFileSync}=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true});mkdirSync('browser-proof',{recursive:true});try{
 const mimePage=await browser.newPage();const media=await (await mimePage.request.get(origin+'/media/display-manifest.json')).json();for(const slug of ['widemeet','jobly','campus237','widemeet-presentation']){const response=await mimePage.request.get(origin+'/'+media.images[slug].file);assert.equal(response.status(),200,slug);assert.match(response.headers()['content-type'],/^image\/(?:jpeg|png|webp)(?:;|$)/,slug+' raster MIME');}await mimePage.close();
 for(const width of [320,390,900,1440])for(const lang of ['','/en','/ar']){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto(origin+lang+'/reference-video/');
 assert.equal(response.status(),200);
 const mark=page.locator('.site-header .wordmark img');await mark.evaluate(n=>n.decode());assert.equal(await mark.getAttribute('src'),'/media/naxa-logo.png');assert.equal(await mark.evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');assert.equal(await mark.evaluate(n=>getComputedStyle(n).padding),'0px');assert.equal(await mark.evaluate(n=>getComputedStyle(n.parentElement).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await page.locator('.vr-experience h1').count(),1);
 assert.equal(await page.locator('.vr-row').count(),4);
 assert.equal(await page.locator('.vr-hero .vr-pill').count(),2);assert.equal(await page.locator('.vr-index,.vr-steps,.site-header #motion-toggle,#chat-motion').count(),0);
 const brand=page.locator('.vr-vision-brand img');assert.equal(await brand.getAttribute('src'),'/media/naxa-logo.png');assert.equal(await brand.evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');assert.equal(await page.locator('.footer-copyright').count(),1);
 assert.equal(await page.locator('.portal-luciole,.scene-progress,.brand-rule').count(),0);
 const footerLogo=page.locator('.site-footer .wordmark img');assert.equal(await footerLogo.getAttribute('src'),'/media/naxa-logo.png');assert.equal(await footerLogo.evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');assert.equal(await footerLogo.evaluate(n=>getComputedStyle(n.parentElement).backgroundColor),'rgba(0, 0, 0, 0)');
 const links=page.locator('.site-footer .footer-content nav');assert.equal(await links.evaluate(n=>getComputedStyle(n).flexDirection),'column');assert.equal(await links.locator('a').count(),8);assert.ok(await links.evaluate(n=>{const a=[...n.querySelectorAll('a')].map(x=>x.getBoundingClientRect());return a.every((x,i)=>i===0||x.top>a[i-1].bottom-1&&Math.abs(x.left-a[0].left)<2)}));
 assert.equal(await page.locator('.vr-row').first().evaluate(n=>getComputedStyle(n).borderTopWidth),'1px');
 assert.equal(await page.locator('.vr-next-product a').getAttribute('href'),lang+'/solutions/naxa-rh/');
 assert.equal(await page.locator('.vr-row-arrow,.vr-index,.vr-project-label [aria-hidden=true]').count(),0);
 assert.equal(await page.locator('.vr-mosaic .vr-project').count(),15);
 assert.equal(await page.locator('.vr-projects .vr-project').count(),4);
 assert.equal(await page.locator('.vr-experience>section').count(),6);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+width+' '+lang);
 assert.equal(await page.locator('.vr-mesh').evaluate(n=>getComputedStyle(n).animationName),'none');
 assert.equal(await page.locator('.vr-portfolio').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(233, 21, 36)');
 const frames=page.locator('.device-showcase .device-frame:visible');assert.ok(await frames.count()>=8);assert.ok(await frames.evaluateAll(nodes=>nodes.every(n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&n.querySelector('img')})));
 const media=await inspectMedia(page,'.vr-experience img');assert.deepEqual(media.broken,[],lang+' / '+width+'px');
 await page.screenshot({path:'browser-proof/video-reference-'+(lang.slice(1)||'fr')+'-'+width+'.png',fullPage:true,animations:'disabled'});
 assert.deepEqual(errors,[]);
 await page.close();
 }
 // Capture actual French institutional routes from the generated manifest before legacy browser tests.
 const auditPage=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const audit=[];const routes=JSON.parse(readFileSync('dist/routes.json','utf8')).filter(r=>!r.startsWith('/en/')&&!r.startsWith('/ar/')&&!r.endsWith('.html'));
 for(const route of routes){const name=route==='/'?'accueil':route.split('/').filter(Boolean).join('--');const errors=[];const onError=e=>errors.push(e.message);auditPage.on('pageerror',onError);const response=await auditPage.goto(origin+route);const {broken,decoded}=await inspectMedia(auditPage);const overflow=await auditPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);await auditPage.screenshot({path:'browser-proof/route-'+name+'.png',fullPage:true,animations:'disabled'});audit.push({route,status:response.status(),title:await auditPage.title(),broken,decoded,overflow,errors});auditPage.off('pageerror',onError);}
 writeFileSync('browser-proof/route-audit.json',JSON.stringify(audit,null,2));await auditPage.close();
 assert.deepEqual(audit.filter(x=>x.status!==200||x.broken.length||x.overflow||x.errors.length),[],'French route audit failures');
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});await page.goto(origin+'/reference-video/');assert.ok(await page.locator('.vr-mesh').evaluate(n=>n.getAnimations().length>0));await page.locator('#motion-toggle').click();assert.equal(await page.locator('.vr-mesh').evaluate(n=>getComputedStyle(n).animationName),'none');await page.close();
 const lazy=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await lazy.goto(origin+'/');const distant=lazy.locator('.vr-mosaic img[data-original-src]').last();assert.equal(await distant.getAttribute('src'),null,'distant original must not be requested before scrolling');await distant.scrollIntoViewIfNeeded();// Poll from the Node test runner; do not evaluate generated strings in the page or weaken CSP.
 const until=Date.now()+30000;let loaded=false;
 while(Date.now()<until){loaded=await distant.evaluate(i=>i.hasAttribute('src')&&i.complete&&i.naturalWidth>0);if(loaded)break;await new Promise(r=>setTimeout(r,150));}
 assert.ok(loaded,'original photo was not loaded after scrolling');
 await distant.evaluate(i=>i.decode());
 assert.equal(await distant.evaluate(i=>new URL(i.currentSrc).pathname),await distant.getAttribute('data-original-src'));await lazy.close();
 console.log('Video reference: 12 viewport/language combinations; media, links, palette, motion pause and screenshot proof passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
