const {chromium}=require(process.env.PLAYWRIGHT_MODULE || "playwright");
const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
const origin=process.env.NAXA_PREVIEW_ORIGIN || "http://127.0.0.1:4173";
try{
 const proof="browser-proof"; require("node:fs").mkdirSync(proof,{recursive:true});
 const routes=JSON.parse(readFileSync("dist/routes.json","utf8"));
 const widths=[320,390,1440], issues=[]; let checked=0;
 for(const width of widths) {
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
  let i=0;
  await Promise.all(Array.from({length:6},async()=>{
   const page=await context.newPage();let route="";page.on("pageerror",e=>issues.push([width,route,e.message]));
   await page.route("**/*",r=>r.request().resourceType()==="image" ? r.abort():r.continue());
   while(i<routes.length) {
    route=routes[i++];
    const pageResponse=await page.goto(origin+route,{waitUntil:"domcontentloaded"});
    assert.equal(pageResponse.status(),200,route);
    const problems=await page.evaluate(()=>{
      const wrong=[],mark=/[←-↿➔-➾‹›⌃⌄▸▾❮❯]/u;
      if(mark.test(document.body.innerText))wrong.push("arrow glyph");
      if(document.documentElement.scrollWidth>innerWidth+1)wrong.push("overflow "+document.documentElement.scrollWidth+"px");
      if(document.querySelectorAll("main h1").length!==1)wrong.push("h1");
      for(const el of document.querySelectorAll("main section,main article,main figure,main li,nav a, header button")) {
       if(!el.getClientRects().length||getComputedStyle(el).visibility==="hidden")continue;
       const closed=el.closest("details:not([open])");
       if(closed&&!el.closest("summary"))continue;
       if(!el.checkVisibility({visibilityProperty:true,contentVisibilityAuto:true}))continue;
       if(!el.textContent.trim()&&!el.querySelector("img,svg,a,iframe,video,input,select,button,canvas")&&!el.getAttribute("aria-label")) {
        wrong.push("blank "+el.className);
       }
       if(getComputedStyle(el).borderRadius!=="0px")wrong.push("radius "+el.className);
       if(mark.test(getComputedStyle(el,"::before").content+getComputedStyle(el,"::after").content))wrong.push("pseudo arrow "+el.className);
      }
      return [...new Set(wrong)];
    });
    if(problems.length)issues.push([width,route,problems]);
    checked++;
   }
   await page.close();
  }));
  await context.close();
 }
 console.log(JSON.stringify({checked,issues},null,2));
 assert.deepEqual(issues,[]);
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
  await page.goto(origin+"/");
  assert.equal(await page.locator(".vr-hero").evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(9, 9, 9)");
  await page.screenshot({path:proof+"/naxa-editorial-hero-"+width+".png"});
  const l=page.getByRole("link",{name:"Parcourir les métiers",exact:true});
  await l.click();assert.equal(new URL(page.url()).hash,"#vr-ecosystems");
  await page.goto(origin+"/solutions/bootik/");
  await page.locator("main h1").waitFor();
  await page.screenshot({path:proof+"/naxa-editorial-bootik-"+width+".png"});
  const d=page.locator(".product-faq details").first();
  await d.locator("summary").press("Enter");assert.equal(await d.getAttribute("open"),"");
  await page.goto(origin+"/contact/#demo-bootik");
  assert.equal(await page.locator("#contact-purpose").inputValue(),"demo");
  assert.equal(await page.locator("#contact-product").inputValue(),"bootik");
  await page.goto(origin+"/solutions/");
  await page.locator("#catalogue-search").fill("BOOTIK");
  assert.equal(await page.locator("#catalogue > li:visible").count(),1);
  await page.locator("#catalogue-search").fill("NAXA RH");
  assert.equal(await page.locator("#catalogue > li:visible").count(),1);
  await page.locator("#catalogue > li:visible a[href='/solutions/naxa-rh/']").first().click();
  await page.waitForURL("**/solutions/naxa-rh/");
  assert.equal(await page.locator("main h1").innerText(),"NAXA RH");
  assert.equal(await page.locator("main a[href$='.apk']").count(),0);
  await page.screenshot({path:proof+"/naxa-editorial-rh-"+width+".png"});
  await page.close();
 }
 console.log("Hero noir, lien de parcours, FAQ clavier, recherche, formulaire prérempli et fiche NAXA RH : 2 largeurs.");
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
