import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true,...(process.env.LOYABLE_TEST_CHROMIUM?{executablePath:process.env.LOYABLE_TEST_CHROMIUM}:{})});
const origin='http://127.0.0.1:4181';
try{
 for(const [path,fixtureAvailable,viewport] of [['/',true,{width:1280,height:900}],['/locataire',true,{width:390,height:844}],['/',false,{width:390,height:844}]]){
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  const docs=fixtureAvailable?['terms','privacy'].map(kind=>({kind,locale:'fr',version:'2026-11-v1',body:'Texte de recette '+kind})):[];
  let observed;
  await context.route('**/session/*',async route=>{
   const action=route.request().url().split('/').at(-1);
   if(action==='legal_catalog')return route.fulfill({json:{documents:docs}});
   if(action==='refresh')return route.fulfill({status:401,json:{}});
   if(action==='login'){
    observed=route.request().postDataJSON();
    return route.fulfill({status:401,json:{}});
   }
   return route.fulfill({status:404,json:{}});
  });
  const page=await context.newPage();
  await page.goto(origin+path);
  if(fixtureAvailable){
   const privacy=page.getByRole('link',{name:'Politique de confidentialité',exact:true});
   await privacy.waitFor();
   await page.getByRole('link',{name:'Conditions générales d’utilisation',exact:true}).waitFor();
   const [document]=await Promise.all([page.waitForEvent('popup'),privacy.click()]);
   await document.getByText('Texte de recette privacy',{exact:true}).waitFor();
   await document.close();
  }
  await page.getByLabel('Identifiant LOYABLE',{exact:true}).fill('LY-TEST01');
  await page.getByLabel('Mot de passe',{exact:true}).fill('fixture-only');
  await page.getByRole('button',{name:'Se connecter',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[role=status]')?.textContent?.includes('Réessayez'));
  assert.deepEqual(observed.entry_legal_notice,fixtureAvailable?{version:'2026-11-v1',locale:'fr'}:undefined);
  assert.equal(await page.getByText(/J’ai lu et j’accepte/).count(),0);
  await context.close();
 }
 console.log('LOYABLE_ENTRY_NOTICE_BROWSER_PASS');
}finally{await browser.close();}
