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

async function qualifyConflicts(page,base,app){
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),hotel=app==='naxa-hotel',permission=hotel?'hotel.conflicts.read':'campus.conflicts.read';
 const s={appId:app,organizationId:id(41),userId:id(42),deviceId:id(43),status:'active',deviceActive:true,siteIds:[id(44)],permissions:[permission,...(hotel?['hotel.conflicts.ack','hotel.tasks.read']:['campus.tasks.read'])],expiresAt:Date.now()+600000};
 const ref={id:id(45),state:hotel?'needs_replacement':'needs_new_proposal',acknowledged:false};let posts=0,ack=false,valid=false;
 await page.route('**/api/duo/workspace',route=>route.fulfill({status:200,json:{session:s,commands:[]}}));
 await page.route('**/api/duo/business',route=>route.fulfill({status:200,json:{references:[]}}));
 await page.route('**/api/duo/conflicts',async route=>{if(route.request().method()==='GET')return route.fulfill({status:200,json:{siteId:s.siteIds[0],rows:[{...ref,acknowledged:ack}],canAcknowledge:hotel}});posts++;assert.deepEqual(route.request().postDataJSON(),{id:ref.id});if(valid)ack=true;return route.fulfill({status:200,json:{status:'acknowledged',id:ref.id,actorId:valid?s.userId:id(99),deviceId:s.deviceId,siteId:s.siteIds[0],reservationConfirmed:false}})});
 await page.route('**/api/duo/tasks',route=>route.fulfill({status:200,json:{siteId:s.siteIds[0],metrics:{total:3,open:1,assigned:1,inProgress:0,completed:1,overdue:1}}}));
 await page.goto(new URL('?workspace=connected',base).href);const loc=x=>page.getByTestId(x);
 await loc('task-metric-total').waitFor();assert.equal(await loc('task-metric-total').textContent(),'3');assert.equal(await loc('task-metric-overdue').textContent(),'1');
 await loc('conflict-row').waitFor();assert.equal(await loc('conflict-row').count(),1);
 if(hotel){await loc('conflict-ack').click();await page.waitForFunction(()=>document.querySelector('[data-testid="conflict-result"]')?.getAttribute('data-state')==='review');valid=true;await loc('conflict-ack').click();await page.waitForFunction(()=>document.querySelector('[data-testid="conflict-result"]')?.getAttribute('data-state')==='acknowledged');await loc('conflict-ack').waitFor({state:'detached'});assert.equal(posts,2)}else{assert.equal(await loc('conflict-ack').count(),0);assert.equal(posts,0)}

 const taskId=id(46),staffRef=id(47),proofRef=id(48),kind=hotel?'cleaning':'lesson_recovery';let taskState='open',taskVersion=0,taskWrites=0;
 await page.route('**/api/duo/task-actions',async route=>{if(route.request().method()==='GET')return route.fulfill({status:200,json:{siteId:s.siteIds[0],rows:taskState==='completed'?[]:[{id:taskId,kind,state:taskState,version:taskVersion,dueAt:Date.now()+60000,options:[taskState==='open'?{action:'assign',referenceId:staffRef}:taskState==='assigned'?{action:'start'}:{action:'complete',referenceId:proofRef}]}]}});const cmd=route.request().postDataJSON();assert.equal(cmd.taskId,taskId);assert.equal(cmd.expectedVersion,taskVersion);assert.equal(cmd.action,taskState==='open'?'assign':taskState==='assigned'?'start':'complete');assert.equal(cmd.referenceId,taskState==='open'?staffRef:taskState==='in_progress'?proofRef:undefined);assert.deepEqual(Object.keys(cmd).sort(),(cmd.action==='start'?['action','eventId','expectedVersion','taskId']:['action','eventId','expectedVersion','referenceId','taskId']));taskWrites++;taskVersion++;taskState=cmd.action==='assign'?'assigned':cmd.action==='start'?'in_progress':'completed';return route.fulfill({status:200,json:{status:'committed',taskId,eventId:cmd.eventId,actorId:s.userId,deviceId:s.deviceId,siteId:s.siteIds[0],state:taskState,version:taskVersion}})});
 await loc('task-dashboard').locator('button').first().click();await loc('task-action-row').getByText(/À affecter · Échéance/).waitFor();for(const action of ['assign','start','complete']){await loc('task-action-'+action).click();await page.waitForFunction(()=>document.querySelector('[data-testid="task-action-result"]')?.getAttribute('data-state')==='committed');}
 await loc('task-action-row').waitFor({state:'detached'});await loc('task-actions').getByText('Aucune tâche ouverte',{exact:true}).waitFor();assert.equal(taskWrites,3);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);console.log(app,'TASK_ACTIONS_UI 3/3 PASS');
 const pageRef=id(55),cursorRef=id(54);let pageRequested=false;
 await page.unroute('**/api/duo/task-actions');
 const pattern=/\/api\/duo\/task-actions(?:\?.*)?$/;
 await page.route(pattern,route=>{const url=new URL(route.request().url()),cursor=url.searchParams.get('cursor');if(cursor){assert.equal(cursor,cursorRef);assert.equal(url.searchParams.get('limit'),'50');pageRequested=true}return route.fulfill({status:200,json:{siteId:s.siteIds[0],rows:[{id:cursor?pageRef:cursorRef,kind,state:'open',version:0,dueAt:Date.now()+60000,options:[]}],nextCursor:cursor?null:cursorRef}})});
 await loc('task-dashboard').locator('button').first().click();await loc('task-next-page').click();await loc('task-action-row').filter({hasText:pageRef.slice(-8)}).waitFor();assert.ok(pageRequested);assert.equal(await loc('task-action-row').count(),1);
 await page.getByRole('button',{name:'Première page'}).click();await loc('task-action-row').filter({hasText:cursorRef.slice(-8)}).waitFor();console.log(app,'TASK_PAGINATION_UI PASS');
 await page.unroute(pattern);
 s.permissions=[];await loc('workspace-refresh').click();await loc('conflict-center').waitFor({state:'detached'});await loc('task-dashboard').waitFor({state:'detached'});
 s.permissions=[hotel?'hotel.tasks.read':'campus.tasks.read'];s.expiresAt=Date.now()+5000;await loc('workspace-refresh').click();await loc('task-metric-total').waitFor();await loc('task-dashboard').waitFor({state:'detached',timeout:10000});assert.equal(await loc('task-metric-total').count(),0);console.log(app,'TASK_SESSION_EXPIRY PASS');
 await page.unroute('**/api/duo/workspace');await page.unroute('**/api/duo/business');await page.unroute('**/api/duo/conflicts');await page.unroute('**/api/duo/tasks');await page.unroute('**/api/duo/task-actions');
 console.log(app,'conflict center PASS');
}

module.exports={qualifyOnline,qualifyConflicts};
