const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
const browser=await chromium.launch({headless:true});
try{
fs.mkdirSync('browser-proof',{recursive:true});
for(const width of [320,390,768,1024,1440]){
const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:4176/',{waitUntil:'networkidle'});
assert.equal(await page.locator('h1').count(),1);
assert.equal(await page.locator('.hero-mark,.section-number').count(),0);
assert.equal(await page.locator('.hero-frame').count(),2);
assert.equal(await page.locator('.hero-frame.current').count(),1);
assert.equal(await page.locator('.about-photo img').count(),1);
assert.equal(await page.locator('.photo-pause').isVisible(),false);
await page.evaluate(()=>document.fonts.ready);
assert.equal(await page.evaluate(()=>document.fonts.check('700 20px Manrope')),true);
assert.equal(await page.locator('h1').innerText(),'Construire aujourd’hui les solutions de demain.');
assert.equal(await page.locator('.directory-intro h2').innerText(),'Des écosystèmes qui rapprochent les possibles.');
assert.equal(await page.locator('.products .product-copy>span').count(),13);
assert.match(await page.locator('.directory-intro>p').innerText(),/déploiement progressif/);
assert.equal(await page.locator('.products li').count(),13);
assert.equal(await page.locator('.products a[href^="https://"]').count(),4);
assert.equal(await page.locator('.products a[href^="mailto:"]').count(),9);
await page.screenshot({path:'browser-proof/'+width+'-initial.png',fullPage:true,animations:'disabled'});
const overflow=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+1||r.left< -1)}).map(el=>({tag:el.tagName,cls:el.className,right:Math.round(el.getBoundingClientRect().right),left:Math.round(el.getBoundingClientRect().left)})).slice(0,30)}));
console.log('GEOMETRY '+width+' '+JSON.stringify(overflow));
assert.equal(overflow.scroll<=overflow.viewport,true,'Horizontal overflow '+width+' '+JSON.stringify(overflow));
await page.locator('footer').scrollIntoViewIfNeeded();
await page.evaluate(async()=>{for(const img of document.images){img.loading='eager';await img.decode()}});
assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0)),true);
await page.addScriptTag({path:process.env.AXE_SCRIPT});
const axe=await page.evaluate(async()=>await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
assert.deepEqual(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
await page.locator('header nav a[href="#solutions"]').click();
assert.equal(new URL(page.url()).hash,'#solutions');
await page.screenshot({path:'browser-proof/'+width+'.png',fullPage:true,animations:'disabled'});
assert.deepEqual(errors,[]);
await page.close();
console.log('PASS '+width+'px');
}
const rotation=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
await rotation.goto('http://127.0.0.1:4176/',{waitUntil:'networkidle'});
await rotation.locator('.photo-pause').click();
const current=await rotation.locator('.hero-frame.current').getAttribute('src');
await rotation.waitForTimeout(5200);
assert.equal(await rotation.locator('.hero-frame.current').getAttribute('src'),current);
await rotation.locator('.photo-pause').click();
await rotation.waitForFunction(src=>document.querySelector('.hero-frame.current')?.getAttribute('src')!==src,current,{timeout:8000});
await rotation.close();
const page=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
await page.goto('http://127.0.0.1:4176/');
assert.equal(await page.locator('.products li:visible').count(),13);await page.close();
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});