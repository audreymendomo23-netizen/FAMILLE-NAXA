const assert=require('node:assert/strict');
async function qualifyConnected(page,base,app){
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),action=app==='naxa-hotel'?'room.transition':'teacher.transition';
 const s={appId:app,organizationId:id(1),userId:id(2),deviceId:id(3),status:'active',deviceActive:true,siteIds:[id(4)],permissions:[action],expiresAt:Date.now()+600000};
 const c={appId:app,organizationId:s.organizationId,siteId:s.siteIds[0],aggregateId:id(5),commandId:id(6),action,expectedVersion:1};
 let allowed=false,mode='retry',requests=0;
 await page.route('**/api/duo/workspace',route=>route.fulfill({status:allowed?200:401,json:allowed?{session:s,commands:[c,{...c,siteId:id(9)}]}:{status:'session_required'}}));
 await page.route('**/api/duo/command',async route=>{requests++;assert.deepEqual(route.request().postDataJSON(),c);if(mode==='retry')return route.fulfill({status:503,json:{status:'retry'}});return route.fulfill({status:200,json:{status:'committed',command:c,actorId:s.userId,deviceId:s.deviceId,version:2}})});
 const loc=x=>page.getByTestId(x),state=async(x,v)=>{await page.waitForFunction(([x,v])=>document.querySelector('[data-testid="'+x+'"]')?.getAttribute('data-state')===v,[x,v])};
 await page.goto(base);await loc('open-connected-workspace').click();await state('connected-status','locked');assert.equal(await loc('workspace-available').count(),0);
 allowed=true;await loc('workspace-refresh').click();await state('connected-status','ready');await loc('workspace-available').waitFor();assert.equal(await loc('workspace-available').count(),1);
 await loc('workspace-enqueue').click();await state('workspace-pending','pending');await page.reload();await state('connected-status','ready');await state('workspace-pending','pending');
 await loc('workspace-sync').click();await state('workspace-pending','retry');mode='commit';await loc('workspace-sync').click();await loc('workspace-pending').waitFor({state:'detached'});assert.equal(requests,2);
 allowed=false;await loc('workspace-refresh').click();await state('connected-status','locked');assert.equal(await loc('workspace-available').count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.unroute('**/api/duo/workspace');await page.unroute('**/api/duo/command');return 8;
}
module.exports={qualifyConnected};
