const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const out=process.env.VISUAL_OUTPUT;
fs.mkdirSync(out,{recursive:true});
const routes=['/','/solutions/','/solutions/loyable/','/solutions/naxa/','/solutions/jobly/','/solutions/agricolte/','/solutions/bootik/','/solutions/zipple/','/solutions/grillad/','/solutions/naxa-security/','/solutions/naxa-hotel/','/solutions/naxa-services/','/solutions/naxa360/','/solutions/cotiz/','/solutions/kiosko/','/solutions/campus237/','/solutions/widemeet/','/solutions/my-naxa/','/groupe/','/carriere/','/contact/','/applications/','/composer/','/academy/','/assistance/','/legal/','/en/solutions/','/ar/contact/'];
const sizes=[{width:390,height:844},{width:900,height:1024},{width:1440,height:900}];
(async()=>{
  const b=await chromium.launch({args:['--lang=en-US']});
  const results=[];
  try{
    for(const size of sizes)for(const route of routes){
      const locale=route.startsWith('/ar/')?'ar':route.startsWith('/en/')?'en-US':'fr-FR';
      for(const [kind,port] of [['baseline',8100],['compose',8099]]){
        if(kind==='baseline'&&route.includes('agricolte'))continue;
        const p=await b.newPage({viewport:size,locale,reducedMotion:'reduce'});
        const errors=[]; const assets=[];
        p.on('response',r=>{if(kind==='compose' && r.url().includes('/composeResources/')){assets.push({url:r.url(),status:r.status()});if(r.status()>=400)errors.push('RESOURCE HTTP '+r.status()+' '+r.url());}});
        p.on('requestfailed',r=>{if(kind==='compose'&&r.url().includes('/composeResources/'))errors.push('RESOURCE FAILED '+r.url());});
        p.on('pageerror',e=>errors.push(e.stack||e.message));
        const name=kind+'-'+size.width+'-'+(route.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'home');
        try{
          const r=await p.goto('http://127.0.0.1:'+port+route,{waitUntil:'networkidle',timeout:60000});
          if(!r?.ok())throw Error('HTTP '+r?.status());
          if(kind==='compose')await p.locator('canvas').first().waitFor({state:'visible',timeout:60000});
          await p.waitForTimeout(1500);
          if(kind==='compose'&&!route.includes('agricolte')&&(route==='/'||route==='/solutions/'||/^\/solutions\/[^/]+\/$/.test(route))&&!assets.some(a=>a.status===200&&a.url.includes('/drawable/')))errors.push('No successful drawable request');
          await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
          if(kind==='baseline') await p.screenshot({path:path.join(out,name+'-full.png'),fullPage:true,animations:'disabled'});
          const localeInfo=await p.evaluate(()=>({lang:navigator.language,languages:navigator.languages,htmlLang:document.documentElement.lang}));
          results.push({kind,route,size,localeInfo,errors,assets});
          if(kind==='compose'&&route==='/'){await p.mouse.move(size.width/2,size.height/2);await p.mouse.wheel(0,Math.round(size.height*.85));await p.waitForTimeout(700);await p.screenshot({path:path.join(out,name+'-orbit.png'),animations:'disabled'});}
        }catch(e){results.push({kind,route,size,assets,errors:[...errors,String(e)]});await p.screenshot({path:path.join(out,name+'-failure.png')}).catch(()=>{});}
        finally{await p.close()}
      }
    }
  }finally{await b.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));}
  const failed=results.filter(x=>x.errors.length);
  console.log(JSON.stringify({checks:results.length,failed},null,2));
  if(failed.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
