import assert from "node:assert/strict";
import {chromium} from "playwright";
import {spawn} from "node:child_process";
import path from "node:path";
import fs from "node:fs/promises";
const root=process.cwd(),origin="http://127.0.0.1:4173",out=root+"/loyable-marketplace-evidence";
await fs.mkdir(out,{recursive:true});
const app=path.join(root,"apps/web/loyable");await fs.access(path.join(app,"dist/index.html"));
// Run the installed Vite directly inside the app, not npm exec from monorepo root.
const server=spawn(process.execPath,[path.join(app,"node_modules/vite/bin/vite.js"),"preview","--host","127.0.0.1","--port","4173","--strictPort","--outDir",path.join(app,"dist")],{cwd:app,stdio:"inherit"});let serverExit=null;server.on("exit",(code,signal)=>{serverExit={code,signal}});
let browser,checks=0;const check=(ok,label)=>{assert.ok(ok,label);checks++};
try{
 let lastProbe="not started";for(let i=0;i<60;i++){if(serverExit)throw Error("Preview exited "+JSON.stringify(serverExit));try{const response=await fetch(origin+"/marketplace",{headers:{Accept:"text/html"},signal:AbortSignal.timeout(3000)});lastProbe=String(response.status);if(response.ok&&(await response.text()).includes('id="root"'))break}catch(e){lastProbe=String(e)}await new Promise(r=>setTimeout(r,500));if(i===59)throw Error("Preview server unavailable; last probe: "+lastProbe)}
 browser=await chromium.launch({headless:true});
 const sizes=[[320,568],[390,844],[768,1024],[844,390],[1024,768],[1440,900]],langs=["fr","en","ff-CM","ar"],themes=["light","dark"];
 for(const [width,height] of sizes)for(const locale of langs)for(const theme of themes){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:"reduce"});
  await context.route("**/session/**",async r=>{const path=new URL(r.request().url()).pathname;if(path.endsWith("n5_marketplace_public"))return r.fulfill({json:{ok:true,data:{rows:[],next_offset:null}}});return r.fulfill({status:401,json:{ok:false}})});
  await context.route("https://**/*",r=>r.abort());
  const page=await context.newPage();const exceptions=[];page.on("pageerror",e=>exceptions.push(e.message));
  for(const route of ["/marketplace","/marketplace/faq","/marketplace/contact"]){
   const response=await page.goto(origin+route+"?lang="+locale+"&theme="+theme);assert.ok(response?.ok(),"Preview route failed "+route);
   await page.locator(".market-root").waitFor();await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(120);
   const label=[width,height,locale,theme,route].join("/");
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"horizontal overflow "+label);
   check(await page.locator(".market-contact-nav a").isVisible(),"contact link invisible "+label);
   check(await page.locator(".market-header nav a").count()===4,"original links "+label);
   const placement=await page.evaluate(()=>{const a=document.querySelector('.market-header nav a[href*="/marketplace/faq"]').getBoundingClientRect(),b=document.querySelector('.market-languages button[lang="fr"]').getBoundingClientRect(),c=document.querySelector('.market-contact-nav a').getBoundingClientRect(),x=document.querySelector('.market-contact-nav').classList.contains("market-contact-nav-positioned");const lo=Math.min(a.right,b.right),hi=Math.max(a.left,b.left);return {positioned:x,centerError:Math.abs((c.left+c.right-lo-hi)/2),fits:c.left>=lo-1&&c.right<=hi+1}});if(placement.positioned)check(placement.centerError<=2&&placement.fits,"contact midpoint "+label);
   const baseline=await page.evaluate(()=>{const nav=document.querySelector(".market-contact-nav"),header=document.querySelector(".market-header");const nodes=Array.from(header.querySelectorAll(":scope > a,:scope > nav > a,:scope > .market-languages > button,:scope > button"));const snap=()=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});const current=snap();const old=nav.style.display;nav.style.display="none";const original=snap();nav.style.display=old;return current.every((r,i)=>r.every((v,j)=>Math.abs(v-original[i][j])<=2))});check(baseline,"original navigation geometry "+label);
   if(route.endsWith("/faq")){check(await page.locator(".market-faq-list details").count()===20,"FAQ count "+label);check(await page.locator(".market-faq-support-launch").count()===1,"FAQ support "+label);check(await page.locator(".market-ai-launch").count()===0,"AI not in FAQ "+label);await page.locator(".market-faq-support-launch").click();await page.mouse.move(0,0);check(await page.locator("#market-faq-support-panel").isVisible(),"support panel opens "+label);check(await page.locator(".market-faq-support-launch").evaluate(el=>["rgb(36, 133, 75)","rgb(30, 117, 64)"].includes(getComputedStyle(el).backgroundColor)),"support launcher green "+label);check(await page.locator("#market-faq-support-panel header").evaluate(el=>getComputedStyle(el).backgroundColor==="rgb(36, 133, 75)"),"support header green "+label);check(await page.locator("#market-faq-support-panel").evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1}),"support panel fits "+label);check(await page.locator(".market-support-title-current").evaluate(el=>getComputedStyle(el).animationName==="none"),"reduced motion support "+label);await page.locator("#market-faq-support-panel header button").click();check(await page.locator("#market-faq-support-panel").count()===0,"support panel closes "+label);await page.locator(".market-faq-list summary").first().click();check(await page.locator(".market-faq-list details").first().getAttribute("open")!==null,"accordion "+label)}
   else if(route.endsWith("/contact")){check(await page.locator(".market-contact-form select option").count()===6,"contact categories "+label);check(await page.locator(".market-contact-whatsapp").isVisible(),"WhatsApp link "+label);check(await page.locator(".market-contact-whatsapp-label svg[aria-hidden=true]").count()===1,"generic message icon "+label);check(await page.locator(".market-contact-whatsapp").getAttribute("href")==="https://wa.me/237681972237","WhatsApp destination "+label);check(await page.locator(".market-contact-whatsapp").innerText().then(s=>!/[0-9]{6,}/.test(s)),"number not visible "+label);check(await page.locator(".market-contact-form button[type=submit]").isDisabled(),"fail closed with no sitekey "+label)}
   else{check(await page.locator(".market-editorial .market-slide").count()>=1,"header image "+label);check(await page.locator(".market-editorial-secondary .market-slide").count()>=1,"secondary image "+label);check(await page.locator(".market-ai-launch").isVisible(),"AI launcher "+label);check(await page.locator(".market-find-assist>button").count()===1,"restored CTA "+label);await page.locator(".market-editorial .market-slide.is-current").evaluate(img=>img.decode());await page.locator(".market-editorial-secondary .market-slide.is-current").evaluate(img=>img.decode());check(await page.locator(".market-editorial .market-slide.is-current").evaluate(img=>img.naturalWidth>0&&img.naturalHeight>0),"header photo decoded "+label);check(await page.locator(".market-editorial-secondary .market-slide.is-current").evaluate(img=>img.naturalWidth>0&&img.naturalHeight>0),"secondary photo decoded "+label);await page.locator(".market-find-assist>button").click();check(await page.locator("#market-ai-panel").isVisible(),"restored CTA opens assistant "+label);await page.keyboard.press("Escape");check(await page.locator("#market-ai-panel").count()===0,"assistant closes "+label)}
   check(await page.locator(".market-header nav a[href='#market-footer-guidance']").count()===1&&await page.locator("#market-footer-guidance").count()===1,"about anchor "+label);check(exceptions.length===0,"runtime errors "+label+": "+exceptions.join("; "));
   console.log("PASS "+label+" — cumulative "+checks+" assertions");
   if(locale==="fr"&&theme==="light"&&[390,1440].includes(width))await page.screenshot({path:out+"/"+width+"-"+route.replaceAll("/","-")+".png",fullPage:true});
  }
  await context.close();
 }
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"no-preference"});
 await context.route("**/session/**",r=>r.fulfill({json:{ok:true,data:{rows:[],next_offset:null}}}));
 await context.route("https://**/*",r=>r.abort());
 const page=await context.newPage();await page.goto(origin+"/marketplace");await page.locator(".market-hero-title-current").waitFor();await page.evaluate(()=>document.fonts.ready);
 const first=await page.locator(".market-hero-title-current").innerText(),photo=await page.locator(".market-editorial .market-slide.is-current").getAttribute("src");
 const before=await page.locator(".market-editorial").boundingBox();
 await page.waitForTimeout(3200);check((await page.locator(".market-hero-title-current").innerText())!==first,"title rotates");
 await page.waitForTimeout(2500);check((await page.locator(".market-editorial .market-slide.is-current").getAttribute("src"))!==photo,"header photo rotates");
 const after=await page.locator(".market-editorial").boundingBox();check(Math.abs(before.height-after.height)<=1&&Math.abs(before.y-after.y)<=1,"header stable");
 console.log("MARKETPLACE RESPONSIVE: "+checks+" assertions passed; synthetic application API, no hosted writes");
 await fs.writeFile(out+"/report.json",JSON.stringify({checks,viewports:sizes,locales:langs,themes,production:false},null,2));await context.close();
}catch(e){await fs.writeFile(out+"/failure.json",JSON.stringify({checks,error:String(e),production:false},null,2));throw e}finally{await browser?.close();server.kill("SIGTERM")}
