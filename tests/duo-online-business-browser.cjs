const assert=require('node:assert/strict');
async function qualifyOnline(page,base,app){
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),action=app==='naxa-hotel'?'reception.checkin':'school.payment';
 const s={appId:app,organizationId:id(11),userId:id(12),deviceId:id(13),status:'active',deviceActive:true,siteIds:[id(14)],permissions:[action],expiresAt:Date.now()+600000};
 const ref={id:id(15),siteId:s.siteIds[0],action},loc=x=>page.getByTestId(x);
 let committed=false,reply='wrong',sent=0;
 await page.route('**/api/duo/workspace',route=>route.fulfill({status:200,json:{session:s,commands:[]}}));
 await page.route('**/api/duo/business',async route=>{
 if(route.request().method()==='GET')return route.fulfill({status:200,json:{references:committed?[]:[ref,{...ref,id:id(16),siteId:id(99)},{...ref,id:id(17),action:'unknown'}]}});
 sent++;assert.deepEqual(route.request().postDataJSON(),{id:ref.id});
 if(reply==='wrong')return route.fulfill({status:200,json:{status:'committed',id:ref.id,actorId:id(99),deviceId:s.deviceId}});
 committed=true;return route.fulfill({status:200,json:{status:'committed',id:ref.id,actorId:s.userId,deviceId:s.deviceId}});
 });
 await page.goto(new URL('?workspace=connected',base).href);await loc('online-business-execute').waitFor();assert.equal(await loc('online-business-execute').count(),1);
 await loc('online-business-execute').click();await page.waitForFunction(()=>document.querySelector('[data-testid="online-business-result"]')?.getAttribute('data-state')==='review');
 reply='correct';await loc('online-business-execute').click();await page.waitForFunction(()=>document.querySelector('[data-testid="online-business-result"]')?.getAttribute('data-state')==='committed');await loc('online-business-execute').waitFor({state:'detached'});assert.equal(sent,2);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.unroute('**/api/duo/workspace');await page.unroute('**/api/duo/business');return 6;
}
module.exports={qualifyOnline};
