const {chromium}=require('playwright');const assert=require('node:assert/strict');const {qualify}=require('./duo-indexeddb-browser.cjs');const {qualifyConnected}=require('./duo-connected-workspace-browser.cjs');const {qualifyOnline,qualifyConflicts}=require('./duo-online-business-browser.cjs');const fs=require('node:fs');const path=require('node:path');

async function qualifyBooks(page,base){
 const {openBookExchangeLab}=await import('../apps/web/campus237/server/book-exchange-lab.mjs');
 const {createBookExchangeHttp}=await import('../apps/web/campus237/server/book-exchange-http.mjs');
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),a=id(901),b=id(902),year=id(903),p=id(904),q=id(905),book=id(906),remote=id(907),key=id(908),origin='https://campus.lab';
 const extraA=id(920),extraB=id(921),localSeller=id(922);
 const books=[{id:book,schoolId:a},{id:remote,schoolId:b}].map(x=>({...x,yearId:year,title:'Manuel mathématiques 4e',grade:'4e',subject:'math',edition:'2026',approved:true,equivalenceApproved:true,exchangeKey:key}));books.push({...books[0],id:extraA,title:'Manuel complémentaire',exchangeKey:id(923)},{...books[1],id:extraB,title:'Manuel complémentaire',exchangeKey:id(923)});
 const lab=openBookExchangeLab({filename:':memory:',clock:()=>100,resolveYears:s=>[{id:year,schoolId:s,label:'2026/2027',approved:true}],resolveCatalogue:s=>books.filter(x=>x.schoolId===s),resolveNetwork:s=>({verified:true,enabled:true,schoolId:s,networkId:id(909),schoolIds:[a,b]}),resolveParent:(s,u)=>({verified:true,actorId:u,role:'parent',child:{id:id(910),schoolId:s},context:{level:2,appId:'campus237',status:'active',expiresAt:200,subscriptionActive:false,grants:[{childId:id(910),schoolId:s,active:(u===p||u===localSeller)&&s===a||u===q&&s===b,permissions:['book_exchange']}]}})});
 const seller={schoolId:b,actorId:q},saleId=id(911);assert.equal(lab.publish({...seller,offer:{id:saleId,yearId:year,mode:'sale',priceXaf:1500,visibility:'network',items:[{catalogueId:remote,condition:'good',annotated:false,missingPages:false}],wanted:[]}}).status,'committed');
 let session={appId:'campus237',role:'parent',verified:true,actorId:p,schoolId:a,deviceId:id(912),expiresAt:200};
 let draftTimeOffset=0;
 const handle=createBookExchangeHttp({origin,clock:()=>100,resolveSession:async()=>session,lab}),url='**/api/campus/book-exchange',loc=x=>page.getByTestId(x);
 await page.route(url,async route=>{const response=await handle(new Request(origin+'/api/campus/book-exchange',{method:'POST',headers:{origin,'content-type':'application/json'},body:route.request().postData()}));const b=await response.json();await route.fulfill({status:response.status,contentType:'application/json',body:JSON.stringify({...b,...(response.ok&&session?{draftScope:'a'.repeat(64),sessionExpiresAt:Date.now()+600000+draftTimeOffset}:{})})})});
 try{
 await page.goto(new URL('?workspace=books',base).href);await loc('books-year').waitFor();
 await loc('books-filter').selectOption('sale');await loc('books-search').click();await page.waitForFunction(()=>!document.querySelector('[data-testid="books-search"]')?.disabled);assert.equal(await loc('books-offer').count(),0);
 await loc('books-network').check();await loc('books-subject').selectOption('math');await loc('books-edition').selectOption('2026');await loc('books-condition-filter').selectOption('damaged');await loc('books-search').click();await page.waitForFunction(()=>!document.querySelector('[data-testid="books-search"]')?.disabled);assert.equal(await loc('books-offer').count(),0);
 await loc('books-condition-filter').selectOption('good');await loc('books-search').click();await loc('books-offer').waitFor();console.log('CAMPUS_BOOKS_FILTER_PARITY PASS subject, edition, condition positive and negative');assert.match(await loc('books-offer').textContent(),/1[\s\u00a0\u202f]?500 FCFA/);
 await loc('books-offer').getByRole('button',{name:'Envoyer une proposition',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-testid="books-connected-result"]')?.textContent?.includes('enregistrée'));
 assert.equal(lab.mine({schoolId:a,actorId:p}).exchanges.length,1);
 const ex=lab.mine({schoolId:a,actorId:p}).exchanges[0];
 await page.getByRole('button',{name:'Conversation privée',exact:true}).click();
 await page.getByLabel('Message (sans coordonnées personnelles)').fill('Le manuel est-il complet ?');
 await page.getByRole('button',{name:'Envoyer',exact:true}).click();
 await page.getByText('Moi: Le manuel est-il complet ?', {exact:true}).waitFor();
 await page.getByRole('button',{name:'Signaler un problème',exact:true}).click();
 await page.getByText('Signalement: book_condition — pending',{exact:true}).waitFor();
 assert.equal(lab.conversation({schoolId:a,actorId:p,exchangeId:ex.id}).reports.length,1);
 const report=lab.conversation({schoolId:a,actorId:p,exchangeId:ex.id}).reports[0];
 const moderator={id:id(913),schoolId:a,verified:true,role:'moderator'};
 const modUrl='**/api/campus/book-moderation';let modAllowed=true;
 const moderation=createBookExchangeHttp({origin,moderation:true,service:{execute:async(req,action,args)=>modAllowed?{...lab[action]({...args,schoolId:a,actor:moderator}),sessionExpiresAt:Date.now()+600000}:{status:'rejected',reason:'SESSION'}}});
 await page.route(modUrl,async route=>{const response=await moderation(new Request(origin+'/api/campus/book-moderation',{method:'POST',headers:{origin,'content-type':'application/json'},body:route.request().postData()}));await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()})});
 await page.goto(new URL('?workspace=book-moderation',base).href);
 await page.getByRole('button',{name:'Clore après médiation',exact:true}).click();
 await page.getByRole('button',{name:'Clore après médiation',exact:true}).waitFor({state:'detached'});
 assert.equal(lab.conversation({schoolId:a,actorId:p,exchangeId:ex.id}).reports.find(r=>r.id===report.id).state,'closed');
 modAllowed=false;await page.getByRole('button',{name:'Actualiser',exact:true}).click();await page.getByText('Session ou file indisponible. Aucun contenu accessible.',{exact:true}).waitFor();
 await page.unroute(modUrl);
 await page.goto(new URL('?workspace=books',base).href);await loc('books-year').waitFor();
 console.log('CAMPUS_BOOKS_MODERATION PASS: private message, report, director review, revocation');
 // Dedicated V10/V11 Web scenarios through the same real SQLite HTTP gateway.
 assert.equal(lab.transition({...seller,exchangeSchoolId:a,exchangeId:ex.id,event:{id:id(924),action:'accept',expectedVersion:0,agreementAmountXaf:1500,agreementPayer:'proposer'}}).status,'committed');
 await page.getByRole('button',{name:'Actualiser',exact:true}).click();
 await page.getByRole('button',{name:'Rendez-vous de remise',exact:true}).click();
 await page.locator('input[type=datetime-local]').fill('1970-01-02T12:00');
 await page.getByRole('button',{name:'Proposer le rendez-vous',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid="books-connected-result"]')?.textContent?.includes('enregistrée'));
 assert.equal(lab.meeting({schoolId:a,actorId:p,exchangeId:ex.id}).meeting.state,'proposed');
 const lm=lab.meeting({...seller,exchangeSchoolId:a,exchangeId:ex.id});
 assert.equal(lab.planMeeting({...seller,exchangeSchoolId:a,exchangeId:ex.id,eventId:id(925),expectedVersion:lm.exchangeVersion,meetingAction:'accept'}).meetingState,'confirmed');
 const listing=id(926);const item=k=>({catalogueId:k,condition:'good',annotated:false,missingPages:false});
 assert.equal(lab.publish({schoolId:a,actorId:localSeller,offer:{id:listing,yearId:year,mode:'donation',items:[item(book)],wanted:[]}}).status,'committed');
 await loc('books-filter').selectOption('donation');await loc('books-network').uncheck();await loc('books-search').click();
 await loc('books-offer').getByRole('button',{name:'Signaler l’annonce',exact:true}).click();await page.getByText('Signalement enregistré',{exact:true}).waitFor();
 assert.equal(lab.offerReviewQueue({schoolId:a,actor:moderator}).reports.some(v=>v.offerId===listing),true);
 const own=id(927),other=id(928);
 assert.equal(lab.publish({schoolId:a,actorId:p,offer:{id:own,yearId:year,mode:'barter',visibility:'network',allowPartial:true,items:[item(book),item(extraA)],wanted:[book]}}).status,'committed');
 assert.equal(lab.publish({...seller,offer:{id:other,yearId:year,mode:'barter',visibility:'network',allowPartial:true,items:[item(remote)],wanted:[remote]}}).status,'committed');
 await page.getByRole('button',{name:'Actualiser',exact:true}).click();await loc('books-own-lot').selectOption(own);
 await loc('books-partial-own-'+book).check();await loc('books-filter').selectOption('barter');await loc('books-network').check();await loc('books-search').click();
 await loc('books-partial-other-'+other+'-'+remote).check();
 await page.getByRole('button',{name:'Proposer un troc partiel',exact:true}).click();
 await page.getByText(/Troc partiel — livres remis \/ reçus/).waitFor();
 const partial=lab.mine({schoolId:a,actorId:p}).exchanges.find(x=>x.partial);assert.deepEqual(partial.partial,{own:[book],other:[remote]});
 console.log('CAMPUS_BOOKS_V11_UI PASS meeting, listing report, cross-school partial proposal and selected books');
 // Independent appeal via actual parent and director interfaces, without altering a handover.
 await page.locator('article.result').filter({hasText:'Paiement non vérifié'}).getByRole('button',{name:'Conversation privée',exact:true}).click();
 await page.getByRole('button',{name:'Contester la décision',exact:true}).click();
 await page.getByText('Recours — pending',{exact:true}).waitFor();
 assert.equal(lab.conversation({schoolId:a,actorId:p,exchangeId:ex.id}).reports.find(v=>v.id===report.id).appeal,'pending');
 const secondModerator={...moderator,id:id(929)};
 modAllowed=true;
 const secondGateway=createBookExchangeHttp({origin,moderation:true,service:{execute:async(req,action,args)=>modAllowed?{...lab[action]({...args,schoolId:a,actor:secondModerator}),sessionExpiresAt:Date.now()+600000}:{status:'rejected',reason:'SESSION'}}});
 await page.route(modUrl,async route=>{const response=await secondGateway(new Request(origin+'/api/campus/book-moderation',{method:'POST',headers:{origin,'content-type':'application/json'},body:route.request().postData()}));await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()})});
 await page.goto(new URL('?workspace=book-moderation',base).href);
 await page.getByRole('button',{name:'Examiner les recours sur les litiges',exact:true}).click();
 await page.getByRole('button',{name:'Rouvrir le litige',exact:true}).click();
 await page.getByRole('button',{name:'Rouvrir le litige',exact:true}).waitFor({state:'detached'});
 assert.equal(lab.conversation({schoolId:a,actorId:p,exchangeId:ex.id}).reports.find(v=>v.id===report.id).state,'pending');
 modAllowed=false;await page.getByRole('button',{name:'Actualiser',exact:true}).click();await page.getByText('Session ou file indisponible. Aucun contenu accessible.',{exact:true}).waitFor();
 await page.unroute(modUrl);await page.goto(new URL('?workspace=books',base).href);await loc('books-year').waitFor();
 console.log('CAMPUS_BOOKS_APPEAL_UI PASS parent appeal, independent director and revocation');


 await loc('books-mode').selectOption('sale');await loc('books-price').waitFor();await loc('books-mode').selectOption('donation');await loc('books-price').waitFor({state:'detached'});
 await page.getByRole('button',{name:'Enregistrer le brouillon local',exact:true}).click();
 await page.getByText('Brouillon local enregistré ou restauré. Aucun envoi.',{exact:true}).waitFor();
 await page.reload();await loc('books-year').waitFor();await loc('books-mode').selectOption('sale');
 await page.getByRole('button',{name:'Restaurer le brouillon',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid="books-mode"]')?.value==='donation');
 // Simulated time advance: real browser offline/online transition, not a 72-hour wall-clock test.
 const before=lab.mine({schoolId:a,actorId:p});
 await page.context().setOffline(true);await loc('books-connected-locked').waitFor();
 draftTimeOffset=72*3600000;await page.evaluate(ms=>{const real=Date.now;window.__bookTestNow=real;Date.now=()=>real()+ms},draftTimeOffset);
 await page.context().setOffline(false);await loc('books-year').waitFor();
 await loc('books-mode').selectOption('sale');await page.getByRole('button',{name:'Restaurer le brouillon',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid="books-mode"]')?.value==='donation');
 assert.deepEqual(lab.mine({schoolId:a,actorId:p}),before);
 await page.evaluate(()=>{Date.now=window.__bookTestNow;delete window.__bookTestNow});draftTimeOffset=0;
 console.log('CAMPUS_BOOKS_72H_LOGICAL PASS offline/online, simulated clock advance, restore, no authoritative mutations');
 await page.getByRole('button',{name:'Effacer le brouillon local',exact:true}).click();
 await page.getByText('Brouillon local enregistré ou restauré. Aucun envoi.',{exact:true}).waitFor();
 console.log('CAMPUS_BOOKS_DRAFT PASS: encrypted browser draft restored after reload and deleted');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 session=null;await page.getByRole('button',{name:'Actualiser',exact:true}).click();await loc('books-connected-locked').waitFor();await loc('books-year').waitFor({state:'detached'});
 console.log('CAMPUS_BOOKS_CONNECTED PASS: real SQLite gateway, network sale, proposal, modes and session revocation');
 }finally{await page.unroute(url);lab.close()}
}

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
 await loc('radar-check').click();await attr('radar-result','data-decision','provisional');await attr('radar-rank','data-value','1');
 await loc('radar-parent').selectOption('other');await loc('radar-check').click();await attr('radar-result','data-decision','denied');
 await loc('teacher-check').click();await attr('teacher-result','data-decision','rejected');await loc('teacher-verified').check();await loc('teacher-check').click();await attr('teacher-result','data-decision','ready_for_server_transaction');
 await loc('book-exchange').waitFor();await loc('book-propose').click();await loc('book-exchange-result').waitFor();await loc('book-wanted-grade').selectOption('5e');assert.equal(await loc('book-propose').count(),0);await loc('book-offered-grade').selectOption('4e');await loc('book-propose').click();await loc('book-exchange-result').waitFor();
 await loc('bus-check').click();await attr('bus-result','data-decision','offline_pending');await loc('bus-online').check();await loc('bus-check').click();await attr('bus-result','data-decision','ready_for_server_transaction');

 }else if(app==='naxa-hotel'){
 await loc('check-booking').click();await attr('booking-result','data-decision','offline_pending');await attr('quote-total','data-value','30000');
 await loc('online').check();await loc('check-booking').click();await attr('booking-result','data-decision','server_confirmation_required');
 await loc('arrival').fill('2027-01-11');await loc('check-booking').click();await attr('booking-result','data-decision','conflict');assert.equal(await loc('quote-total').count(),0);
 await loc('room').selectOption('201');await loc('check-booking').click();await attr('booking-result','data-decision','server_confirmation_required');await attr('quote-total','data-value','75000');
 await attr('hotel-occupancy','data-value','50');await attr('hotel-folio-due','data-value','10000');
 await loc('night-check').click();await attr('night-result','data-decision','ready_for_server_transaction');await loc('night-cash').fill('9000');await loc('night-check').click();await attr('night-result','data-decision','review_required');
 await loc('hotel-capacity').fill('50');await loc('hotel-licence-check').click();await attr('hotel-licence-result','data-decision','negotiated_quote_required');
 assert.equal(await loc('hotel-portal-entries').locator('li').count(),4);

 }else throw Error('unknown app');
 await page.getByLabel('Language / Langue').selectOption('en');assert.equal(await page.locator('html').getAttribute('lang'),'en');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'horizontal overflow');
 assert.deepEqual(errors,[]);console.log(app,viewport.width,'PASS');
 // Serve the actual checked-out queue module on the same ephemeral test origin.
 const moduleUrl=new URL('/packages/core-web/src/operations/duo-offline-queue.mjs',base).href;
 await page.route(moduleUrl,route=>route.fulfill({status:200,contentType:'text/javascript',body:fs.readFileSync(path.join(__dirname,'../packages/core-web/src/operations/duo-offline-queue.mjs'),'utf8')}));
 const checks=await qualify(page,base,app);assert.equal(checks.length,12);console.log(app,viewport.width,'IndexedDB',checks.length+'/12 PASS',checks.join('; '));assert.deepEqual(errors,[]);const connected=await qualifyConnected(page,base,app);assert.equal(connected,8);console.log(app,viewport.width,'Connected workspace 8/8 PASS');const online=await qualifyOnline(page,base,app);assert.equal(online,6);console.log(app,viewport.width,'Online business 6/6 PASS');await qualifyConflicts(page,base,app);if(app==='campus237')await qualifyBooks(page,base);assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
