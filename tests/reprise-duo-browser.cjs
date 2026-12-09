const {chromium}=require('playwright');const assert=require('node:assert/strict');
const app=process.argv[2];const base=process.env.DEMO_URL;
(async()=>{const browser=await chromium.launch({headless:true});try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
 const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(base);const loc=id=>page.getByTestId(id);const attr=async(id,key,value)=>{await loc(id).waitFor();assert.equal(await loc(id).getAttribute(key),value);};
 if(app==='campus237'){
 await loc('check-access').click();await attr('access-result','data-decision','allowed');
 await loc('parent-context').selectOption('other');await loc('check-access').click();await attr('access-result','data-decision','denied');
 await loc('parent-context').selectOption('linked');await loc('parent-resource').selectOption('grades');await loc('check-access').click();await attr('access-result','data-decision','allowed');
 await loc('parent-resource').selectOption('family_ai');await loc('check-access').click();await attr('access-result','data-decision','denied');
 await loc('parent-subscription').check();await loc('check-access').click();await attr('access-result','data-decision','allowed');
 await loc('parent-context').selectOption('level1');await loc('parent-resource').selectOption('receipt');await loc('check-access').click();await attr('access-result','data-decision','denied');
 await loc('allocate-fee').click();await attr('fee-registration','data-value','2000');await attr('fee-tuition','data-value','1000');
 await loc('fee-amount').fill('8000');await loc('allocate-fee').click();await attr('fee-remainder','data-value','1000');
 }else if(app==='naxa-hotel'){
 await loc('check-booking').click();await attr('booking-result','data-decision','offline_pending');await attr('quote-total','data-value','30000');
 await loc('online').check();await loc('check-booking').click();await attr('booking-result','data-decision','server_confirmation_required');
 await loc('arrival').fill('2027-01-11');await loc('check-booking').click();await attr('booking-result','data-decision','conflict');assert.equal(await loc('quote-total').count(),0);
 await loc('room').selectOption('201');await loc('check-booking').click();await attr('booking-result','data-decision','server_confirmation_required');await attr('quote-total','data-value','75000');
 }else throw Error('unknown app');
 await page.getByLabel('Language / Langue').selectOption('en');assert.equal(await page.locator('html').getAttribute('lang'),'en');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'horizontal overflow');
 assert.deepEqual(errors,[]);console.log(app,viewport.width,'PASS');await page.close();
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
