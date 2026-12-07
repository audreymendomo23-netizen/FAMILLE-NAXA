import {scopedLocalTransport} from './local-transport';
import {execute as centralIdentity,phoneHash} from '../../../../scripts/grillad/central-identity.mjs';
import {run as runPushWorker} from '../../../../supabase/functions/grillad-push/worker.mjs';
import {test,expect} from '@playwright/test';
import {translate} from '../src/grillad-locale.mjs';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const endpoint='http://127.0.0.1:4182/functions/v1/grillad', key=process.env.GRILLAD_LOCAL_ANON!;
const apiPort=process.env.GRILLAD_LOCAL_API_PORT??'',dbPort=process.env.GRILLAD_LOCAL_DB_PORT??'';
const localApi=process.env.GRILLAD_LOCAL_API??'';
const validPort=(value:string)=>/^\d{1,5}$/.test(value)&&Number(value)>=1024&&Number(value)<=65535;
if(!validPort(apiPort)||!validPort(dbPort)||!['http://127.0.0.1:'+apiPort,'http://localhost:'+apiPort].includes(localApi))throw Error('LOCAL_ONLY');
const accounts=JSON.parse(readFileSync(process.env.RUNNER_TEMP+'/grillad-real-accounts.json','utf8'));
const org='d2000000-0000-0000-0000-000000000001',site='d3000000-0000-0000-0000-000000000001',other='d3000000-0000-0000-0000-000000000002',day=new Date(Date.now()+3600000).toISOString().slice(0,10);
async function invoke(request,body,token?,status=200){
 const r=await request.post(endpoint,{headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{})},data:body,maxRedirects:0});
 expect(r.status(),String(body.action)+' '+String(body.operation||'')).toBe(status);
 return (await r.json()).result;
}
async function login(request,role){
 const a=accounts[role],s=await invoke(request,{action:'login',phone:a.phone,password:a.password,installation:randomUUID(),platform:'web'});
 expect(s.user_id===a.id).toBe(true);expect(s.sites.some(x=>x.site===site&&x.role===role)).toBe(true);return s.access;
}
function scoped(request,token){return (body,status=200)=>invoke(request,{org,site,...body},token,status)}
function mutation(call){return (operation,payload,event=randomUUID(),status=200)=>call({action:'mutate',event,operation,payload},status)}
async function close(request,token){if(token)await invoke(request,{action:'logout'},token)}
test('@identity separate identities, wrong credentials, anonymous denial, role scope and logout',async({request})=>{
 await invoke(request,{action:'snapshot',org,site,from:day,to:day},undefined,401);
 await invoke(request,{action:'login',phone:accounts.owner.phone,password:'not-the-password',installation:randomUUID(),platform:'web'},undefined,401);
 const owner=await login(request,'owner'),seller=await login(request,'seller');
 try{
  const a=await invoke(request,{action:'workspace'},owner),b=await invoke(request,{action:'workspace'},seller);
  expect(a.some(x=>x.site===other)).toBe(true);expect(b.some(x=>x.site===other)).toBe(false);
  await scoped(request,seller)({action:'snapshot',site:other,from:day,to:day},403);
  await scoped(request,seller)({action:'snapshot',org:randomUUID(),from:day,to:day},403);
  const p=await scoped(request,owner)({action:'profile_get'});
  await scoped(request,owner)({action:'profile_set',name:'Propriétaire recette',revision:p.revision});
  const q=await scoped(request,seller)({action:'profile_get'});expect(q.display_name).not.toBe('Propriétaire recette');
 }finally{await close(request,seller);await close(request,owner)}
});
test('@catalogue five families, boundaries, history and unauthorized changes',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner),s=scoped(request,seller),m=mutation(o),v=mutation(s);
 try{
  for(const family of ['Porc','Poulet','Poisson','Brochettes','Omelettes']){
   const item=randomUUID();await m('add_item',{name:family+' test',family,price:1000,cost:400},item);
   await m('prepare',{item,qty:0},randomUUID(),400);await m('prepare',{item,qty:-1},randomUUID(),400);
   await m('prepare',{item,qty:3});
   const priceEvent=randomUUID();
   const change=await m('change_price',{item,price:1200,reason:'Tarif test'},priceEvent);
   expect(change.old_price).toBe(1000);expect(change.new_price).toBe(1200);
   expect(Number.isNaN(Date.parse(change.effective_at))).toBe(false);
   // Existing immutable event ledger, read only in this disposable database.
   expect(localSql("select count(*) from grillad_private.events where org='"+org+"' and site='"+site+"' and id='"+priceEvent+"' and actor='"+accounts.owner.id+"' and action='change_price' and created_at is not null and payload->>'item'='"+item+"' and result->>'old_price'='1000' and result->>'new_price'='1200'")).toBe('1');
   await v('change_price',{item,price:1500,reason:'Interdit'},randomUUID(),403);
   await m('set_item_active',{item,active:false,reason:'Stock restant'},randomUUID(),400);
   await m('adjust_stock',{item,delta:-4,reason:'Impossible'},randomUUID(),400);
   await m('adjust_stock',{item,delta:-3,reason:'Correction de recette'});
   await m('set_item_active',{item,active:false,reason:'Archive test'});
   await m('set_item_active',{item,active:true,reason:'Réactivation'});
  }
  await m('add_item',{name:'Interdit',family:'Pizza',price:100},randomUUID(),400);
  const x=await o({action:'snapshot',from:day,to:day});expect(x.items).toHaveLength(5);
  expect(x.items.map(i=>i.family).sort()).toEqual(['Porc','Poulet','Poisson','Brochettes','Omelettes'].sort());
  await m('open_cash',{opening:0});
  for(const item of x.items){
   await m('prepare',{item:item.id,qty:2});
   const sold=await v('sell',{item:item.id,qty:1,price:1200,received:1200});
   expect(sold.total).toBe(1200);expect(sold.remaining).toBe(1);
  }
  const after=await o({action:'snapshot',from:day,to:day});
  expect(after.items).toHaveLength(5);
  for(const item of after.items)expect(item).toMatchObject({sold:1,remaining:1,price:1200});
  expect(after.finance.ca).toBe(6000);
  expect((await m('close_cash',{counted:6000})).difference).toBe(0);
 }finally{await close(request,seller);await close(request,owner)}
});
test('@cash tender declaration, reconcile, cancel, cash closing and replay',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner),s=scoped(request,seller),m=mutation(o),v=mutation(s);
 try{
  const item=randomUUID();await m('add_item',{name:'Poulet test',family:'Poulet',price:1000,cost:400},item);await m('prepare',{item,qty:10});
  await m('open_cash',{opening:0});
  const sale=randomUUID(),p={item,qty:1,price:1000,received:1000};
  const one=await v('sell',p,sale);expect(await v('sell',p,sale)).toEqual(one);
  await v('sell',{...p,received:999},randomUUID(),400);
  const mobile=randomUUID();await v('sell',{...p,method:'mtn_momo'},mobile);
  await m('reconcile_mobile',{receipt:mobile,source:'direct',amount:1000,reference:'CI-REF-ONLY'});
  await v('sell',{...p,method:'orange_money'});
  const doomed=randomUUID();await v('sell',p,doomed);
  const beforeDeny=await o({action:'snapshot',from:day,to:day});
  const deniedEvent=randomUUID();
  await v('cancel_sale',{sale:doomed,reason:'Interdit'},deniedEvent,403);
  const afterDeny=await o({action:'snapshot',from:day,to:day});
  expect(afterDeny.finance).toEqual(beforeDeny.finance);
  expect(afterDeny.cash).toEqual(beforeDeny.cash);
  expect(afterDeny.items.find(i=>i.id===item)).toEqual(beforeDeny.items.find(i=>i.id===item));
  expect(localSql("select count(*) from grillad_private.events where id='"+deniedEvent+"'")).toBe('0');
  const cancel=randomUUID(),cp={sale:doomed,reason:'Saisie erronée'};const c=await m('cancel_sale',cp,cancel);expect(await m('cancel_sale',cp,cancel)).toEqual(c);
  const afterCancel=await o({action:'snapshot',from:day,to:day});
  expect(afterCancel.items.find(i=>i.id===item).remaining).toBe(beforeDeny.items.find(i=>i.id===item).remaining+1);
  expect(afterCancel.finance.ca).toBe(beforeDeny.finance.ca-1000);
  expect(afterCancel.cash.expected).toBe(beforeDeny.cash.expected-1000);
  expect(localSql("select count(*) from grillad_private.sales where id='"+doomed+"' and cancelled_by='"+accounts.owner.id+"' and cancelled_at is not null and cancel_reason='Saisie erronée'")).toBe('1');
  const expense=randomUUID(),ep={label:'Bois',value:100};
  const exp=await m('expense',ep,expense);expect(await m('expense',ep,expense)).toEqual(exp);
  const expenses=await o({action:'snapshot',from:day,to:day});
  expect(expenses.expenses.filter(e=>e.id===expense)).toHaveLength(1);
  expect(expenses.expenses.find(e=>e.id===expense)).toMatchObject({value:100,actor:accounts.owner.id,status:'paid'});
  expect((await o({action:'snapshot',site:other,from:day,to:day})).expenses.some(e=>e.id===expense)).toBe(false);
  const snap=await o({action:'snapshot',from:day,to:day});expect(snap.finance.ca).toBe(3000);expect(snap.finance.encaissements).toBe(1000);expect(snap.finance.mtn_declared).toBe(1000);expect(snap.finance.orange_declared).toBe(1000);
  await m('close_cash',{counted:899},randomUUID(),400);
  const closing=await m('close_cash',{counted:900});expect(closing.difference).toBe(0);
  await v('sell',p,randomUUID(),400);
 }finally{await close(request,seller);await close(request,owner)}
});
test('@read-models reports, profile, notices, attendance, prediction and absent external services',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner),s=scoped(request,seller);
 try{
  const x=await o({action:'snapshot',from:day,to:day});expect(x.finance.ca).toBe(0);
  const y=await s({action:'snapshot',from:day,to:day});expect(y.finance).toBeNull();
  await o({action:'report',from:day,to:day,network:false});
  await s({action:'report',from:day,to:day,network:true},403);
  for(const action of ['notice_feed','daily_list','attendance_status','prediction','pilotage_status','connect_list','security_list','profile_get']){
   const result=await o({action});expect(result!==undefined,action).toBe(true);
  }
  await o({action:'notice_set',category:'stock',enabled:false});
  const z=await o({action:'security_list'});expect(z.live_request_available).toBe(false);
  // Unknown partner token must fail closed; malformed and unknown QR have no public catalogue.
  await invoke(request,{action:'connect_catalog',qr:'unconfigured_local_qr_token_0123456789'},undefined,403);
  await invoke(request,{action:'connect_catalog',qr:'short'},undefined,403);
  // Renewal-only endpoint is intentionally unavailable during a valid subscription.
  await o({action:'renewal_status'},403);await s({action:'renewal_status'},403);
  // Controlled state transition in this job's disposable local DB only.
  function subscriptionState(expired:boolean){
   if(process.env.GRILLAD_CI_LOCAL!=='1'||process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!=='audreymendomo23-netizen/FAMILLE-NAXA'||process.env.GITHUB_REF!=='refs/heads/work/grillad-foundation-20261127'||!localApi)throw Error('LOCAL_ONLY');
   const sql="update famille_core.subscriptions set status='"+(expired?"expired":"active")+"',ends_at=now()"+(expired?"-interval '1 hour'":"+interval '1 day'")+" where organization_id='"+org+"' and app_id=(select id from famille_core.applications where code='grillad')";
   const out=execFileSync('psql',['-X','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',dbPort,'-U','postgres','-d','postgres','-c',sql],{encoding:'utf8',env:{PATH:process.env.PATH,PGPASSWORD:'postgres'}});
   expect(out.trim()).toBe('UPDATE 1');
  }
  subscriptionState(true);
  try{
   await o({action:'snapshot',from:day,to:day},403);
   await s({action:'snapshot',from:day,to:day},403);
   const list=await o({action:'renewal_status'});expect(list.central_requests).toEqual([]);
   await s({action:'renewal_status'},403);await o({action:'renewal_status',site:other},403);
   const event=randomUUID(),body={action:'renewal_action',event,operation:'renewal_request',payload:{plan:'grillad_premium_month'}};
   const renewal=await o(body);expect(renewal.status).toBe('pending');expect(await o(body)).toEqual(renewal);
   const history=await o({action:'renewal_status'});expect(history.central_requests.some(x=>x.id===event&&x.status==='pending'&&x.amount===6000)).toBe(true);
   const cancel={action:'renewal_action',event:randomUUID(),operation:'central_request_cancel',payload:{request:event,reason:'Fin de recette locale'}};
   expect((await o(cancel)).status).toBe('cancelled');
  }finally{subscriptionState(false)}
  expect((await o({action:'snapshot',from:day,to:day})).finance.ca).toBe(0);
  await o({action:'renewal_status'},403);
  // REC-37/39: real gateway writes, then backdate only disposable fixture business timestamps.
  // Three completed historical services, each running from 18:00 through the next midnight.
  const m=mutation(o),v=mutation(s),item=randomUUID(),sparse=randomUUID();
  await m('add_item',{name:'Historique CI',family:'Poulet',price:1000,cost:400},item);
  await m('add_item',{name:'Historique insuffisant CI',family:'Poisson',price:500,cost:200},sparse);
  const initial=await o({action:'prediction'});
  expect(initial.items.find(x=>x.item===item)).toMatchObject({quality:'insufficient',quantity:null,observed_days:0});
  await s({action:'prediction'},403);
  const baseDate=new Date(day+'T00:00:00Z');
  const past=(days:number)=>new Date(baseDate.getTime()-days*86400000).toISOString().slice(0,10);
  const history=[past(4),past(3),past(2)];
  localSql("insert into grillad_private.service_policy(org,site,start_minute,effective_from,enabled) values('"+org+"','"+site+"',1080,'"+history[0]+"',true)");
  const cashIds:string[]=[];
  for(const serviceDay of history){
   const preparation=randomUUID(),cash=randomUUID(),sale1=randomUUID(),sale2=randomUUID();
   await m('prepare',{item,qty:2},preparation);
   await m('open_cash',{opening:0},cash);
   await v('sell',{item,qty:1,price:1000,received:1000},sale1);
   await v('sell',{item,qty:1,price:1000,received:1000},sale2);
   expect((await m('close_cash',{counted:2000})).difference).toBe(0);
   cashIds.push(cash);
   // All IDs are generated in this test. Use WAT offsets explicitly, not runner timezone.
   const start="'"+serviceDay+" 18:00:00+01'::timestamptz";
   localSql("begin; update grillad_private.preparations set created_at="+start+"+interval '1 hour' where id='"+preparation+"'; update grillad_private.cash set opened_at="+start+",closed_at="+start+"+interval '9 hours' where id='"+cash+"'; update grillad_private.sales set created_at="+start+"+case when id='"+sale1+"' then interval '5 hours' else interval '7 hours' end where id in ('"+sale1+"','"+sale2+"'); update grillad_private.cash_receipts set recorded_at="+start+"+case when id='"+sale1+"' then interval '5 hours' else interval '7 hours' end where id in ('"+sale1+"','"+sale2+"') and org='"+org+"' and site='"+site+"'; commit;");
  }
  const dailyTick=()=>JSON.parse(localSql("set role service_role; select public.grillad_daily_tick(50);").split('\n').at(-1)!);
  const tick=dailyTick();
  expect(tick.changed).toBeGreaterThanOrEqual(3);
  const summaries=await o({action:'daily_list'});
  for(const serviceDay of history){
   const row=summaries.find(x=>x.service_day===serviceDay);
   expect(row).toMatchObject({version:1,data:{ca:2000,encaissements:2000,prepared:2,sold:2,cost:800,cash_difference:0,reviewed_cash_difference:0,provisional:false,basis:'server_confirmed_only'}});
   expect(Date.parse(row.ends_at)-Date.parse(row.starts_at)).toBe(86400000);
   expect(new Date(row.starts_at).toISOString()).toBe(serviceDay+'T17:00:00.000Z');
  }
  expect(dailyTick().changed).toBe(0);
  await s({action:'daily_list'},403);
  const beforeForecast=await o({action:'snapshot',from:history[0],to:day});
  const forecast=await o({action:'prediction'});
  expect(forecast.items.find(x=>x.item===item)).toMatchObject({quality:'limited_stock',quantity:2,observed_days:3,possible_shortages:3,remaining:0,additional_preparation:2});
  expect(forecast.items.find(x=>x.item===sparse)).toMatchObject({quality:'insufficient',quantity:null,observed_days:0});
  expect(forecast.ca_estimate).toBeNull();
  const afterForecast=await o({action:'snapshot',from:history[0],to:day});
  expect(afterForecast.items).toEqual(beforeForecast.items);
  expect(afterForecast.finance).toEqual(beforeForecast.finance);
  const manager=await login(request,'manager');
  try{
   const g=mutation(scoped(request,manager)),recount=randomUUID();
   expect((await g('cash_recount_request',{cash:cashIds[0],counted:1950,reason:'Recomptage historique CI'},recount)).status).toBe('pending');
   expect((await m('cash_recount_decide',{request:recount,decision:'approved',reason:'Contrôle CI'})).status).toBe('approved');
   expect(dailyTick().changed).toBe(1);
   const corrected=(await o({action:'daily_list'})).find(x=>x.service_day===history[0]);
   expect(corrected).toMatchObject({version:2,data:{ca:2000,cash_difference:0,reviewed_cash_difference:-50}});
   expect(localSql("select count(*) from grillad_private.daily_summary where org='"+org+"' and site='"+site+"' and service_day='"+history[0]+"' and version=1 and data->>'reviewed_cash_difference'='0'")).toBe('1');
   expect(dailyTick().changed).toBe(0);
   const dailyId='daily:'+history[0];
   let feed=await o({action:'notice_feed'});
   expect(feed.items.filter(x=>x.id===dailyId)).toHaveLength(1);
   expect((await s({action:'notice_feed'})).items.some(x=>x.id===dailyId)).toBe(false);
   expect(await o({action:'notice_ack',id:dailyId})).toBe(true);
   expect(await o({action:'notice_ack',id:dailyId})).toBe(true);
   expect((await o({action:'notice_feed'})).items.filter(x=>x.id===dailyId)).toEqual([expect.objectContaining({id:dailyId,read:true})]);
   // A historical service with a register still open at its boundary must be provisional.
   const openId=randomUUID();
   await m('open_cash',{opening:0},openId);
   const historicalStart="'"+history[2]+" 20:00:00+01'::timestamptz";
   localSql("update grillad_private.cash set opened_at="+historicalStart+" where id='"+openId+"'");
   expect(dailyTick().changed).toBeGreaterThanOrEqual(1);
   const provisional=(await o({action:'daily_list'})).find(x=>x.service_day===history[2]);
   expect(provisional.data).toMatchObject({provisional:true,open_cash_count:1,ca:2000});
   expect((await m('close_cash',{counted:0})).difference).toBe(0);
   localSql("update grillad_private.cash set closed_at="+historicalStart+"+interval '3 hours' where id='"+openId+"'");
   expect(dailyTick().changed).toBeGreaterThanOrEqual(1);
   expect((await o({action:'daily_list'})).find(x=>x.service_day===history[2]).data).toMatchObject({provisional:false,open_cash_count:0,ca:2000});
   expect(dailyTick().changed).toBe(0);
  }finally{await close(request,manager)}
 }finally{await close(request,seller);await close(request,owner)}
});
test('@resilience competing real HTTP sales and replay, no oversell',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner),s=scoped(request,seller),m=mutation(o);
 try{
  const item=randomUUID();await m('add_item',{name:'Poisson concurrence',family:'Poisson',price:1000,cost:400},item);await m('prepare',{item,qty:3});await m('open_cash',{opening:0});
  const events=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];const p={item,qty:1,price:1000,received:1000};
  const responses=await Promise.all(events.map(event=>request.post(endpoint,{headers:{apikey:key,Authorization:'Bearer '+seller},data:{action:'mutate',org,site,event,operation:'sell',payload:p}})));
  expect(responses.filter(r=>r.status()===200)).toHaveLength(3);expect(responses.filter(r=>r.status()===400)).toHaveLength(1);
  const i=responses.findIndex(r=>r.status()===200);const first=(await responses[i].json()).result;
  expect(await mutation(s)('sell',p,events[i])).toEqual(first);
  const snap=await o({action:'snapshot',from:day,to:day});expect(snap.finance.ca).toBe(3000);expect(snap.items.find(x=>x.id===item).remaining).toBe(0);
  // Lost acknowledgement: commit the batch, discard its response, reconnect and replay identical IDs.
  const cash=snap.cash.id,prep=randomUUID(),sale=randomUUID(),batch=randomUUID();
  const lines=[{event:prep,operation:'prepare',payload:{item,qty:2}},{event:sale,operation:'sell',payload:{item,qty:1,price:1000,received:1000}}];
  const body={action:'offline_batch',event:batch,day,cash,lines};
  await s(body);
  const reconnect=await login(request,'seller');
  try{
   const again=scoped(request,reconnect);
   const result=await again(body);expect(result).toMatchObject({id:batch,count:2});
   expect(await again(body)).toEqual(result);
   await again({...body,event:randomUUID()},400);
   await again({...body,lines:[...lines.slice(0,1),{...lines[1],payload:{...lines[1].payload,qty:2}}]},400);
   const after=await o({action:'snapshot',from:day,to:day});
   expect(after.finance.ca).toBe(4000);expect(after.items.find(x=>x.id===item).remaining).toBe(1);
   expect(localSql("select count(*) from grillad_private.sales where id='"+sale+"' and org='"+org+"' and site='"+site+"'")).toBe('1');
   expect(localSql("select count(*) from grillad_private.cash_receipts where id='"+sale+"' and org='"+org+"' and site='"+site+"'")).toBe('1');
   const rejected=randomUUID(),rolledBack=randomUUID();
   await again({action:'offline_batch',event:randomUUID(),day,cash,lines:[{event:rolledBack,operation:'prepare',payload:{item,qty:1}},{event:rejected,operation:'expense',payload:{label:'Interdit hors-ligne',value:100}}]},400);
   expect(localSql("select count(*) from grillad_private.events where id in ('"+rejected+"','"+rolledBack+"')")).toBe('0');
   expect((await o({action:'snapshot',from:day,to:day})).items.find(x=>x.id===item).remaining).toBe(1);
   expect((await m('close_cash',{counted:4000})).difference).toBe(0);
  }finally{await close(request,reconnect)}
 }finally{await close(request,seller);await close(request,owner)}
});

// Three independent Auth users; manager is bound to site A and has no network-wide grant.
test('@manager third real identity, site isolation and manager operations',async({request})=>{
 let owner,seller,manager;
 try{
  owner=await login(request,'owner');seller=await login(request,'seller');manager=await login(request,'manager');
  expect(new Set([owner,seller,manager]).size).toBe(3);
  const w=await invoke(request,{action:'workspace'},manager);
  expect(w.some(x=>x.site===site&&x.role==='manager')).toBe(true);
  expect(w.some(x=>x.site===other)).toBe(false);
  const m=scoped(request,manager),o=scoped(request,owner),s=scoped(request,seller);
  await m({action:'snapshot',site:other,from:day,to:day},403);
  await m({action:'snapshot',org:randomUUID(),from:day,to:day},403);
  expect((await m({action:'snapshot',from:day,to:day})).finance).not.toBeNull();
  expect((await s({action:'snapshot',from:day,to:day})).finance).toBeNull();
  const item=randomUUID();
  await mutation(o)('add_item',{name:'Poulet responsable',family:'Poulet',price:1000,cost:400},item);
  await mutation(m)('prepare',{item,qty:2});
  await mutation(m)('open_cash',{opening:0});
  await mutation(s)('sell',{item,qty:1,price:1000,received:1000});
  expect((await m({action:'snapshot',from:day,to:day})).finance.ca).toBe(1000);
  const b=await o({action:'snapshot',site:other,from:day,to:day});
  expect(b.finance.ca).toBe(0);expect(b.items.some(i=>i.id===item)).toBe(false);
  await s({action:'snapshot',site:other,from:day,to:day},403);
  const c=await mutation(m)('close_cash',{counted:1000});expect(c.difference).toBe(0);
  await m({action:'report',site:other,from:day,to:day,network:false},403);
  const local=await m({action:'report',from:day,to:day,network:false});
  expect(local.ca).toBe(1000);expect(local.sites).toHaveLength(1);
  const changeMode=mutation(o);
  expect((await changeMode('set_network_mode',{centralized:false,reason:'Recette indépendante'})).centralized).toBe(false);
  const newSites=[randomUUID(),randomUUID()];
  for(const [index,newSite] of newSites.entries()){
   const p={name:'Extension CI '+index,reason:'Recette multi-site'};
   const made=await changeMode('create_site',p,newSite);
   expect(made).toMatchObject({id:newSite,enabled:true});
   expect(await changeMode('create_site',p,newSite)).toEqual(made);
  }
  const directory=await invoke(request,{action:'workspace'},owner);
  for(const newSite of newSites)expect(directory.some(x=>x.site===newSite&&x.role==='owner')).toBe(true);
  const independent=await o({action:'pilotage_status'});
  expect(independent.network_allowed).toBe(false);
  await o({action:'report',from:day,to:day,network:true},403);
  const ob=scoped(request,owner),mb=(operation,payload,event=randomUUID())=>ob({action:'mutate',site:other,operation,payload,event});
  const itemB=randomUUID();
  await mb('add_item',{name:'Poisson site B',family:'Poisson',price:500,cost:200},itemB);
  await mb('prepare',{item:itemB,qty:2});
  await mb('open_cash',{opening:0});
  await mb('sell',{item:itemB,qty:1,price:500,received:500});
  expect((await mb('close_cash',{counted:500})).difference).toBe(0);
  expect((await o({action:'report',site:other,from:day,to:day,network:false})).ca).toBe(500);
  expect((await changeMode('set_network_mode',{centralized:true,reason:'Recette consolidée'})).centralized).toBe(true);
  expect((await o({action:'pilotage_status'})).network_allowed).toBe(true);
  await m({action:'report',from:day,to:day,network:true},403);
  await s({action:'report',from:day,to:day,network:true},403);
  const report=(from=day,to=day,filters={})=>o({action:'report',from,to,network:true,...filters});
  const aggregate=await report();
  expect(aggregate).toMatchObject({ca:1500,quantity:2,sales_count:2,encaissements:1500,cost:600,network:true,basis:'confirmed_server_only'});
  expect(aggregate.sites.find(x=>x.site===site).ca).toBe(1000);
  expect(aggregate.sites.find(x=>x.site===other).ca).toBe(500);
  expect(aggregate.sites.reduce((sum,x)=>sum+x.ca,0)).toBe(aggregate.ca);
  expect(aggregate.by_family.find(x=>x.family==='Poulet').ca).toBe(1000);
  expect(aggregate.by_family.find(x=>x.family==='Poisson').ca).toBe(500);
  expect(aggregate.by_seller.find(x=>x.actor===accounts.seller.id).ca).toBe(1000);
  expect((await report(day,day,{item})).ca).toBe(1000);
  expect((await report(day,day,{family:'Poisson'})).ca).toBe(500);
  expect((await report(day,day,{actor:accounts.seller.id})).ca).toBe(1000);
  const start=new Date(day+'T00:00:00Z');
  for(const days of [6,29,364]){
   const from=new Date(start.getTime()-days*86400000).toISOString().slice(0,10);
   expect((await report(from,day)).ca).toBe(1500);
  }
  const target=await changeMode('target',{day,amount:2000});
  expect((await o({action:'snapshot',from:day,to:day})).target).toBe(2000);
  expect(localSql("select count(*) from famille_core.plans p join famille_core.applications a on a.id=p.app_id where a.code='grillad' and p.status='active' and (p.code,p.amount_fcfa,p.billing_period) in (('grillad_access_month',2000,'monthly'),('grillad_access_year',24000,'yearly'),('grillad_premium_month',6000,'monthly'),('grillad_premium_year',60000,'yearly'))")).toBe('4');
 }finally{for(const token of [manager,seller,owner])await close(request,token)}
});

// Same real local gateway and provisioner; only the targeted team job opts into four extra Auth users.
test('@team-assignment dynamic seller assignment and independent multi-site teams',async({request})=>{
 expect(process.env.GRILLAD_LOCAL_TEAM_FIXTURE).toBe('1');
 const owner=await login(request,'owner'),original=await login(request,'seller'),o=scoped(request,owner),m=mutation(o),tokens:string[]=[];
 try{
  const a=randomUUID(),b=randomUUID();
  for(const [id,name] of [[a,'Equipe A CI'],[b,'Equipe B CI']]){
   expect(await m('create_site',{name,reason:'Recette équipes'},id)).toMatchObject({id,enabled:true});
  }
  const teams=[[a,['seller','seller4','seller5']],[b,['seller6','seller7']]] as const;
  expect(new Set(teams.flatMap(([,roles])=>roles.map(role=>accounts[role].id))).size).toBe(5);
  const setRole=(where,user,role,event=randomUUID())=>o({action:'mutate',site:where,event,operation:'set_team_assignment',payload:{user,role,reason:'Recette affectation'}});
  await setRole(site,accounts.seller.id,'none');
  await scoped(request,original)({action:'snapshot',from:day,to:day},403);
  await scoped(request,original)({action:'mutate',event:randomUUID(),operation:'prepare',payload:{item:randomUUID(),qty:1}},403);
  for(const [where,roles] of teams){
   for(const role of roles){
    const e=randomUUID(),u=accounts[role].id;
    const assigned=await setRole(where,u,'seller',e);
    expect(assigned).toMatchObject({user:u,site:where,role:'seller'});
    expect(await setRole(where,u,'seller',e)).toEqual(assigned);
   }
  }
  for(const [where,roles] of teams){
   const item=randomUUID(),mut=(operation,payload,event=randomUUID())=>o({action:'mutate',site:where,event,operation,payload});
   const amount=where===a?1000:500;
   await mut('add_item',{name:'Article '+where,family:'Poulet',price:amount,cost:200},item);
   await mut('prepare',{item,qty:roles.length+1});await mut('open_cash',{opening:0});
   for(const role of roles){
    const account=accounts[role];
    const session=await invoke(request,{action:'login',phone:account.phone,password:account.password,installation:randomUUID(),platform:'web'});
    expect(session.user_id).toBe(account.id);tokens.push(session.access);
    const work=await invoke(request,{action:'workspace'},session.access);
    expect(work.filter(x=>x.role==='seller').map(x=>x.site)).toEqual([where]);
    const seller=scoped(request,session.access),event=randomUUID(),op={action:'mutate',site:where,event,operation:'sell',payload:{item,qty:1,price:amount,received:amount}};
    expect((await seller(op)).total).toBe(amount);
    expect((await seller(op)).total).toBe(amount);
    const foreign=where===a?b:a;
    await seller({action:'snapshot',site:foreign,from:day,to:day},403);
    await seller({...op,site:foreign,event:randomUUID()},403);
    expect(localSql("select count(*) from grillad_private.sales where id='"+event+"' and site='"+where+"' and actor='"+account.id+"'")).toBe('1');
   }
   const snap=await o({action:'snapshot',site:where,from:day,to:day});
   expect(snap.finance.ca).toBe(amount*roles.length);
   expect(snap.items.find(x=>x.id===item).remaining).toBe(1);
   expect((await mut('close_cash',{counted:amount*roles.length})).difference).toBe(0);
   const report=await o({action:'report',site:where,from:day,to:day,network:false});
   expect(report.ca).toBe(amount*roles.length);expect(report.by_seller).toHaveLength(roles.length);
   expect(report.by_seller.map(x=>x.actor).sort()).toEqual(roles.map(role=>accounts[role].id).sort());
  }
  expect(localSql("select count(distinct actor) from grillad_private.sales where org='"+org+"' and site in ('"+a+"','"+b+"')")).toBe('5');
  console.log('GRILLAD_REAL_DYNAMIC_TEAM_ASSIGNMENTS_PASS');
 }finally{for(const token of [...tokens,original,owner])await close(request,token)}
});

function localSql(sql:string){
 if(process.env.GRILLAD_CI_LOCAL!=='1'||process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!=='audreymendomo23-netizen/FAMILLE-NAXA'||process.env.GITHUB_REF!=='refs/heads/work/grillad-foundation-20261127'||!localApi)throw Error('LOCAL_ONLY');
 return execFileSync('psql',['-XAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',dbPort,'-U','postgres','-d','postgres','-c',sql],{encoding:'utf8',env:{PATH:process.env.PATH,PGPASSWORD:'postgres'}}).trim();
}
const partnerOrg='d7000000-0000-4000-8000-000000000001',partnerSite='d7000000-0000-4000-8000-000000000002',link='d7000000-0000-4000-8000-000000000003',camera='d7000000-0000-4000-8000-000000000004';
function partnerFixture(kind:'zipple'|'naxa_security'){
 localSql("insert into famille_core.organizations(id,legal_name,organization_type,status) values('"+partnerOrg+"','LOCAL CI partner','retail','active'); update famille_core.applications set status='active' where code='"+kind+"'; insert into famille_core.organization_apps(organization_id,app_id,status) select '"+partnerOrg+"',id,'active' from famille_core.applications where code='"+kind+"'; insert into famille_core.locations(id,organization_id,name) values('"+partnerSite+"','"+partnerOrg+"','LOCAL CI partner'); insert into famille_core.plans(app_id,code,name,amount_fcfa,billing_period) select id,'grillad-local-partner-fixture','Fixture',1,'monthly' from famille_core.applications where code='"+kind+"'; insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) select '"+partnerOrg+"',app_id,id,'active',now()-interval '1 day',now()+interval '1 day' from famille_core.plans where code='grillad-local-partner-fixture';");
}
test('@zipple bilateral consent, paired QR, independent sale and revocation via actual gateway',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner),m=mutation(o),qr='grillad_local_partner_qr_0123456789',table='9'.repeat(64),item=randomUUID();
 try{
  partnerFixture('zipple');
  const h="encode(sha256(convert_to('"+qr+"','UTF8')),'hex')",th="encode(sha256(convert_to('"+table+"','UTF8')),'hex')";
  await invoke(request,{action:'connect_catalog',qr},undefined,403);
  localSql("select public.grillad_partner_approval('zipple','"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"','"+accounts.owner.id+"',repeat('a',64),repeat('b',64)); select public.grillad_partner_zipple('"+link+"','"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"',"+h+",now()+interval '1 day');");
  await invoke(request,{action:'connect_pair',qr,table},undefined,403);
  localSql("select public.grillad_connect_pair_set('"+link+"',"+th+",'"+accounts.owner.id+"',repeat('c',64),true)");
  expect(await invoke(request,{action:'connect_pair',qr,table})).toMatchObject({approved:true,separate_orders:true,separate_tenders:true});
  await m('add_item',{name:'Poulet Connect CI',family:'Poulet',price:1000,cost:400},item);await m('prepare',{item,qty:3});await m('open_cash',{opening:0});
  await m('connect_item_set',{link,item,enabled:true,reason:'Recette locale'});
  const cat=await invoke(request,{action:'connect_catalog',qr});expect(cat.items).toHaveLength(1);expect(cat.items[0]).not.toHaveProperty('cost');expect(cat.items[0]).not.toHaveProperty('remaining');
  const order=randomUUID(),body={action:'connect_submit',qr,order,lines:[{item,qty:2}]};
  expect((await invoke(request,body)).total).toBe(2000);expect((await invoke(request,body)).id).toBe(order);
  for(const next of ['accepted','preparing','ready','handed'])await o({action:'connect_transition',order,event:randomUUID(),next,...(next==='handed'?{received:2000}:{})});
  expect((await invoke(request,{action:'connect_status',qr,order})).status).toBe('handed');
  const x=await o({action:'snapshot',from:day,to:day});expect(x.finance.ca).toBe(2000);expect(x.finance.connect_ca).toBe(2000);expect(x.items.find(x=>x.id===item).remaining).toBe(1);
  await scoped(request,seller)({action:'connect_list'},403);
  await o({action:'connect_transition',site:other,order,event:randomUUID(),next:'handed',received:2000},403);
  const direct=randomUUID();
  await mutation(scoped(request,seller))('sell',{item,qty:1,price:1000,received:1000},direct);
  const separate=await o({action:'snapshot',from:day,to:day});
  expect(separate.finance).toMatchObject({ca:3000,direct_ca:1000,connect_ca:2000,encaissements:3000});
  expect(separate.items.find(x=>x.id===item).remaining).toBe(0);
  expect(localSql("select count(*) from grillad_private.cash_receipts where org='"+org+"' and site='"+site+"' and ((source='direct' and id='"+direct+"') or (source='connect' and id='"+order+"'))")).toBe('2');
  const ownerFeed=await o({action:'notice_feed'});
  expect(ownerFeed.items.filter(n=>n.id==='connect:'+order)).toHaveLength(1);
  expect((await scoped(request,seller)({action:'notice_feed'})).items.some(n=>n.category==='connect')).toBe(false);
  expect((await o({action:'notice_feed',site:other})).items.some(n=>n.category==='connect')).toBe(false);
  localSql("update famille_core.subscriptions set status='expired',ends_at=now()-interval '1 hour' where organization_id='"+partnerOrg+"'");
  await invoke(request,{action:'connect_catalog',qr},undefined,403);
  await invoke(request,{action:'connect_submit',qr,order:randomUUID(),lines:[{item,qty:1}]},undefined,403);
  localSql("update famille_core.subscriptions set status='active',ends_at=now()+interval '1 day' where organization_id='"+partnerOrg+"'");
  expect((await m('close_cash',{counted:3000})).difference).toBe(0);
  localSql("select public.grillad_connect_pair_set('"+link+"',"+th+",'"+accounts.owner.id+"',repeat('c',64),false)");
  await invoke(request,{action:'connect_pair',qr,table},undefined,403);
  await m('connect_link_set',{link,enabled:false,reason:'Fin recette'});
  await invoke(request,{action:'connect_catalog',qr},undefined,403);
 }finally{await close(request,seller);await close(request,owner)}
});
test('@security actual database projection, scoped access and source revocation',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner);
 try{
  partnerFixture('naxa_security');
  localSql("create table public.sec_organizations(id uuid primary key,active boolean not null); create table public.sec_sites(id uuid primary key,organization_id uuid not null,active boolean not null); create table public.sec_devices(id uuid primary key,organization_id uuid not null,site_id uuid not null,label text,kind text,observed_at timestamptz); create table public.sec_incidents(id uuid primary key,organization_id uuid not null,site_id uuid not null,device_id uuid,occurred_at timestamptz); insert into public.sec_organizations values('"+partnerOrg+"',true); insert into public.sec_sites values('"+partnerSite+"','"+partnerOrg+"',true); insert into public.sec_devices values('"+camera+"','"+partnerOrg+"','"+partnerSite+"','Camera CI','camera',now());");
  localSql("select public.grillad_partner_approval('security','"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"','"+accounts.owner.id+"',repeat('d',64),repeat('e',64)); select public.grillad_security_bind('"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"','"+partnerOrg+"','"+partnerSite+"'); select public.grillad_security_project('"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"');");
  const incident=randomUUID();
  localSql("insert into public.sec_incidents values('"+incident+"','"+partnerOrg+"','"+partnerSite+"','"+camera+"',now()); update public.sec_devices set observed_at=now()-interval '3 minutes' where id='"+camera+"'; select public.grillad_security_project('"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"'); select public.grillad_security_project('"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"');");
  let x=await o({action:'security_list'});expect(x.available).toBe(true);expect(x.cameras.find(c=>c.id===camera)).toMatchObject({status:'unknown'});expect(x.live_request_available).toBe(false);
  expect(x.incidents.filter(i=>i.id===incident)).toHaveLength(1);
  expect((await o({action:'security_list',site:other})).cameras).toEqual([]);
  await o({action:'security_list',org:randomUUID()},403);
  const notice='security:'+incident;
  expect((await o({action:'notice_feed'})).items.filter(n=>n.id===notice)).toHaveLength(1);
  expect((await o({action:'notice_feed',site:other})).items.some(n=>n.id===notice)).toBe(false);
  expect((await scoped(request,seller)({action:'notice_feed'})).items.some(n=>n.id===notice)).toBe(false);
  await scoped(request,seller)({action:'security_list'},403);
  await o({action:'security_live_session',camera},503);
  localSql("update public.sec_sites set active=false where id='"+partnerSite+"'");
  x=await o({action:'security_list'});expect(x.available).toBe(false);expect(x.cameras).toEqual([]);
 }finally{await close(request,seller);await close(request,owner)}
});
test('@billing-recovery hosted contracts in real local Auth, independent proof and recovery request',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner);
 try{
  const recovery=await invoke(request,{action:'recovery',phone:accounts.owner.phone});expect(recovery.received).toBe(true);
  expect(Number(localSql("select count(*) from famille_private.recovery_requests where app_code='grillad' and login_hash=encode(sha256(convert_to('grillad:"+accounts.owner.phone+"','UTF8')),'hex')"))).toBeGreaterThan(0);
  localSql("select public.grillad_subscription_destination_set('orange_money','LOCAL CI beneficiary','FIXTURE-DEST',true); update famille_core.subscriptions set status='expired',ends_at=now()-interval '1 hour' where organization_id='"+org+"'");
  const event=randomUUID();await o({action:'renewal_action',event,operation:'renewal_request',payload:{plan:'grillad_premium_month'}});
  const q=await o({action:'payment_quote',request:event,channel:'orange_money'});expect(q.amount).toBe(6000);expect(q.provider_connected).toBe(false);
  await scoped(request,seller)({action:'payment_quote',request:event,channel:'orange_money'},403);
  const proof=await o({action:'subscription_declare',request:event,reference:'LOCAL-CI-PROOF',amount:6000,payer:'699000011',occurred:new Date().toISOString()});
  expect(proof).toBeTruthy();await o({action:'snapshot',from:day,to:day},403);
  expect(localSql("select status from famille_core.subscriptions where organization_id='"+org+"'")).toBe('expired');
 }finally{await close(request,seller);await close(request,owner)}
});
test('@push true Android-tagged Auth registration, preference and opt-out without external FCM',async({request})=>{
 const a=accounts.seller,s=await invoke(request,{action:'login',phone:a.phone,password:a.password,installation:randomUUID(),platform:'android'}),seller=s.access;
 const owner=await login(request,'owner'),o=scoped(request,owner),v=scoped(request,seller);
 try{
  const item=randomUUID();await mutation(o)('add_item',{name:'Push CI',family:'Poulet',price:1000,cost:400},item);
  await v({action:'push_register',enabled:true,token:'local-fixture-token-not-fcm-'+'x'.repeat(40),project:'wrong'},400);
  expect((await v({action:'push_register',enabled:true,token:'local-fixture-token-not-fcm-'+'x'.repeat(40),project:'grillad'})).registered).toBe(true);
  const event=randomUUID();await mutation(v)('prepare',{item,qty:1},event);
  const feed=await v({action:'notice_feed'});expect(feed.items.some(x=>x.id==='event:'+event)).toBe(true);
  expect(feed.items.filter(x=>x.id==='event:'+event)).toHaveLength(1);
  await mutation(v)('prepare',{item,qty:1},event);
  const m=mutation(o),cash=randomUUID(),sale=randomUUID(),attendance=randomUUID();
  await m('open_cash',{opening:0},cash);
  await mutation(v)('sell',{item,qty:1,price:1000,received:1000},sale);
  await m('close_cash',{counted:900,reason:'Écart CI'});
  await m('set_attendance_policy',{enabled:true,staff_informed:true,reason:'CI',latitude:4.05,longitude:9.7,radius_m:200,max_accuracy_m:50,max_age_seconds:300,photo_retention_days:1});
  const proof={action:'attendance_capture',event:attendance,kind:'arrival',at:new Date().toISOString(),lat:4.05,lon:9.7,accuracy:10,photo:Buffer.from('ffd8ff030000000000000000000000ffd9','hex').toString('base64')};
  await v(proof);await v(proof);
  const ids=['event:'+event,'event:'+sale,'cash-gap:'+cash,'attendance:'+attendance];
  const notices=(await o({action:'notice_feed'})).items;
  for(const id of ids)expect(notices.filter(x=>x.id===id)).toHaveLength(1);
  const own=(await v({action:'notice_feed'})).items;
  expect(own.some(x=>x.id==='cash-gap:'+cash)).toBe(false);
  expect(own.some(x=>x.id==='attendance:'+attendance)).toBe(true);
  for(const n of notices){expect(n).not.toHaveProperty('photo');expect(n).not.toHaveProperty('latitude');expect(n).not.toHaveProperty('token')}
  expect((await o({action:'notice_feed',site:other})).items.some(x=>ids.includes(x.id))).toBe(false);
  const claims=JSON.parse(localSql("select public.grillad_push_claim(50)"));expect(claims.length).toBeGreaterThan(0);expect(claims.every(x=>!('token' in x))).toBe(true);
  expect((await v({action:'push_register',enabled:false})).registered).toBe(false);
  for(const c of claims)expect(localSql("select public.grillad_push_start('"+c.id+"') is null")).toBe('t');
  expect(Number(localSql("select count(*) from grillad_private.push_attempts where status='skipped'"))).toBe(claims.length);
 }finally{await close(request,seller);await close(request,owner)}
});

test('@finance-review incomplete cost, immutable historical sale and independently approved cash recount',async({request})=>{
 const owner=await login(request,'owner'),manager=await login(request,'manager'),seller=await login(request,'seller'),o=scoped(request,owner),m=mutation(o),g=mutation(scoped(request,manager)),s=mutation(scoped(request,seller));
 try{
  const item=randomUUID();await m('add_item',{name:'Cout CI',family:'Poulet',price:1000},item);
  await m('set_cost_composition',{item,reason:'Incomplet',components:[{label:'Intrant',amount:400},{label:'Charbon',amount:null}]});
  let x=await o({action:'snapshot',from:day,to:day});expect(x.items.find(i=>i.id===item).cost_quality).toBe('incomplete');
  await m('set_cost_composition',{item,reason:'Lot',batch_units:3,components:[{label:'Intrant',amount:1000},{label:'Charbon',amount:100}]});
  x=await o({action:'snapshot',from:day,to:day});expect(x.items.find(i=>i.id===item).cost).toBe(367);
  await g('prepare',{item,qty:3});await g('open_cash',{opening:0});const sale=randomUUID();await s('sell',{item,qty:1,price:1000,received:1000},sale);
  await m('set_cost_composition',{item,reason:'Nouvelle estimation',components:[{label:'Intrant',amount:600}]});
  const pre=await o({action:'snapshot',from:day,to:day});expect(pre.finance.ca).toBe(1000);expect(pre.finance.cost).toBe(367);
  const cash=pre.cash.id;await g('close_cash',{counted:1000});const req=randomUUID(),data={cash,counted:950,reason:'Recomptage CI'};
  expect((await g('cash_recount_request',data,req)).status).toBe('pending');
  await g('cash_recount_decide',{request:req,decision:'approved',reason:'Interdit'},randomUUID(),403);
  await m('cash_recount_decide',{request:req,decision:'approved',reason:'Vérifié'});
  x=await o({action:'snapshot',from:day,to:day});expect(x.cash_history.find(c=>c.id===cash)).toMatchObject({counted:1000,reviewed_counted:950,reviewed_difference:-50});expect(x.finance.ca).toBe(1000);
  await s('sell',{item,qty:1,price:1000,received:1000},randomUUID(),400);
 }finally{for(const t of [seller,manager,owner])await close(request,t)}
});
test('@attendance-review separate missing departure proof and independent approval',async({request})=>{
 const owner=await login(request,'owner'),manager=await login(request,'manager'),seller=await login(request,'seller'),o=scoped(request,owner),s=scoped(request,seller),m=mutation(scoped(request,manager));
 try{
  await mutation(o)('set_attendance_policy',{enabled:true,staff_informed:true,reason:'CI',latitude:4.05,longitude:9.7,radius_m:200,max_accuracy_m:50,max_age_seconds:300,photo_retention_days:1});
  const arrival=randomUUID(),at=new Date(Date.now()-120000).toISOString(),photo=Buffer.from('ffd8ff000000000000000000000000ffd9','hex').toString('base64');
  const proof={action:'attendance_capture',event:arrival,kind:'arrival',at,lat:4.05,lon:9.7,accuracy:10,photo};
  await s({...proof,lat:5},400);await s(proof);await s(proof);
  const event=randomUUID(),payload={arrival,seconds:30,reason:'Départ oublié CI'};expect((await mutation(s)('missing_departure_request',payload,event)).status).toBe('pending');
  await mutation(s)('missing_departure_decide',{request:event,decision:'approved',reason:'Interdit'},randomUUID(),403);
  await m('missing_departure_decide',{request:event,decision:'approved',reason:'Contrôlé'});
  const status=await s({action:'attendance_status'});expect(status.history).toHaveLength(1);expect(status.history[0].kind).toBe('arrival');expect(status.history[0].open_arrival).toBe(false);expect(status.missing_departures.find(x=>x.id===event).status).toBe('approved');
  // Normal attendance, distinct proofs after the completed missing-departure interval.
  const arrival2=randomUUID(),departure2=randomUUID(),base=Date.now();
  const photoA=Buffer.from('ffd8ff010000000000000000000000ffd9','hex').toString('base64');
  const photoD=Buffer.from('ffd8ff020000000000000000000000ffd9','hex').toString('base64');
  const a2={...proof,event:arrival2,at:new Date(base-60000).toISOString(),photo:photoA};
  const d2={...proof,event:departure2,kind:'departure',at:new Date(base-20000).toISOString(),photo:photoD};
  expect(await s(a2)).toMatchObject({id:arrival2,confirmed:true,kind:'arrival'});
  await s({...d2,photo:photoA},400);
  expect(await s(d2)).toMatchObject({id:departure2,confirmed:true,kind:'departure'});
  expect(await s(d2)).toMatchObject({id:departure2,confirmed:true});
  const paired=(await s({action:'attendance_status'})).history;
  expect(paired.find(x=>x.id===departure2)).toMatchObject({actor:accounts.seller.id,paired_arrival:arrival2,duration_seconds:40,effective_duration_seconds:40,photo_available:true});
  expect(paired.find(x=>x.id===arrival2)).toMatchObject({actor:accounts.seller.id,open_arrival:false,photo_available:true});
  for(const x of paired){expect(x).not.toHaveProperty('photo');expect(x).not.toHaveProperty('latitude');expect(x).not.toHaveProperty('longitude')}
  expect(await s({action:'attendance_photo',id:arrival2})).toMatchObject({id:arrival2,jpeg:photoA});
  expect(await o({action:'attendance_photo',id:departure2})).toMatchObject({id:departure2,jpeg:photoD});
  await s({action:'attendance_photo',id:departure2,site:other},403);
  await o({action:'attendance_photo',id:departure2,org:randomUUID()},403);
  expect(localSql("select count(*) from grillad_private.attendance where id in ('"+arrival2+"','"+departure2+"') and org='"+org+"' and site='"+site+"' and actor='"+accounts.seller.id+"'")).toBe('2');
  expect(localSql("select count(distinct photo_hash) from grillad_private.attendance where id in ('"+arrival2+"','"+departure2+"')")).toBe('2');
  expect(localSql("select count(*) from grillad_private.attendance_photo_access where proof_id in ('"+arrival2+"','"+departure2+"')")).toBe('2');
 }finally{for(const t of [seller,manager,owner])await close(request,t)}
});
test('@push-worker real RPC lifecycle and FCM transport boundary stub, no external delivery',async({request})=>{
 const a=accounts.seller,s=await invoke(request,{action:'login',phone:a.phone,password:a.password,installation:randomUUID(),platform:'android'}),seller=s.access;
 const owner=await login(request,'owner'),o=scoped(request,owner),v=scoped(request,seller);
 try{
  const item=randomUUID();await mutation(o)('add_item',{name:'Worker CI',family:'Poulet',price:1000,cost:400},item);
  await v({action:'push_register',enabled:true,token:'fixture-worker-not-real-fcm-'+'x'.repeat(40),project:'grillad'});
  const event=randomUUID();await mutation(v)('prepare',{item,qty:1},event);
  let sent=0;
  const fixtureFetch=async(url,init)=>{
   const u=new URL(String(url));if(u.origin==='https://idupfjbkwjcavyisxteo.supabase.co'&&/^\/rest\/v1\/rpc\/grillad_push_(claim|start|finish)$/.test(u.pathname))return fetch(localApi+u.pathname,init);
   if(u.href==='https://fcm.googleapis.com/v1/projects/grillad/messages:send'){sent++;const m=JSON.parse(init.body).message;expect(m.data).toEqual({app:'grillad',kind:'inbox'});expect(m).not.toHaveProperty('notification');return new Response(JSON.stringify({name:'projects/grillad/messages/local-fixture'}),{status:200})}
   throw Error('EXTERNAL_NETWORK_FORBIDDEN');
  };
  const secret='local-fixture-job-secret-'.padEnd(40,'x'),env={url:'https://idupfjbkwjcavyisxteo.supabase.co',service:process.env.GRILLAD_LOCAL_SERVICE,jobSecret:secret,account:JSON.stringify({type:'service_account',project_id:'grillad',client_email:'fixture@grillad.iam.gserviceaccount.com',private_key:'-----BEGIN PRIVATE KEY-----\nfixture\n-----END PRIVATE KEY-----'})};
  const job=()=>runPushWorker(new Request('http://127.0.0.1/job',{method:'POST',headers:{'x-grillad-job-secret':secret}}),env,fixtureFetch,async()=> 'local-fixture-bearer');
  const first=await job();expect(first.status).toBe(200);expect((await first.json()).accepted).toBeGreaterThan(0);expect(sent).toBeGreaterThan(0);
  expect(Number(localSql("select count(*) from grillad_private.push_attempts where notice_id='event:"+event+"' and status='accepted'"))).toBe(1);
  const before=sent,second=await job();expect(second.status).toBe(200);expect(sent).toBe(before);
 }finally{await close(request,seller);await close(request,owner)}
});
test('@zipple-mobile manual tender and no double imputation or external debit',async({request})=>{
 const owner=await login(request,'owner'),o=scoped(request,owner),m=mutation(o),qr='grillad_local_mobile_qr_0123456789',item=randomUUID();
 try{
  partnerFixture('zipple');
  const h="encode(sha256(convert_to('"+qr+"','UTF8')),'hex')";
  localSql("select public.grillad_partner_approval('zipple','"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"','"+accounts.owner.id+"',repeat('a',64),repeat('b',64)); select public.grillad_partner_zipple('"+link+"','"+org+"','"+site+"','"+partnerOrg+"','"+partnerSite+"',"+h+",now()+interval '1 day');");
  await m('add_item',{name:'Mobile Connect',family:'Poulet',price:1000,cost:400},item);await m('prepare',{item,qty:3});await m('open_cash',{opening:0});await m('connect_item_set',{link,item,enabled:true,reason:'CI'});
  const order=randomUUID();await invoke(request,{action:'connect_submit',qr,order,lines:[{item,qty:1}]});
  for(const next of ['accepted','preparing','ready'])await o({action:'connect_transition',order,event:randomUUID(),next});
  const handed={action:'connect_transition',order,event:randomUUID(),next:'handed',received:1000,method:'mtn_momo'};
  await o(handed);await o(handed);
  const x=await o({action:'snapshot',from:day,to:day});expect(x.finance.ca).toBe(1000);expect(x.finance.connect_ca).toBe(1000);expect(x.finance.mtn_declared).toBe(1000);expect(x.finance.encaissements).toBe(0);
  expect((await m('close_cash',{counted:0})).difference).toBe(0);
 }finally{await close(request,owner)}
});

test('@central-review verified identity, actual recovery request and unchanged shared Auth password',async({request})=>{
 const owner=await login(request,'owner'),operator=accounts.manager.id,user=accounts.owner.id,phone=accounts.owner.phone;
 try{
  expect((await invoke(request,{action:'recovery',phone})).received).toBe(true);
  const hash=phoneHash(phone);
  const recovery=localSql("select id from famille_private.recovery_requests where app_code='grillad' and login_hash='"+hash+"' order by created_at desc limit 1");
  expect(recovery).toMatch(/^[0-9a-f-]{36}$/);
  const env={GRILLAD_CENTRAL_URL:'https://idupfjbkwjcavyisxteo.supabase.co',GRILLAD_CENTRAL_TARGET:'idupfjbkwjcavyisxteo',GRILLAD_CENTRAL_SERVICE_KEY:process.env.GRILLAD_LOCAL_SERVICE};
  const methods=[];
  const fetcher=async(url,init)=>{const u=new URL(String(url));if(u.origin!=='https://idupfjbkwjcavyisxteo.supabase.co'||!(u.pathname==='/auth/v1/admin/users/'+user||u.pathname==='/rest/v1/rpc/grillad_identity_review'))throw Error('LOCAL_CENTRAL_BOUNDARY');methods.push(init.method);return fetch(localApi+u.pathname,init)};
  const input={kind:'recovery',event:randomUUID(),operator,user,phone,proof:'f'.repeat(64),identityVerified:true,request:recovery};
  await expect(centralIdentity({...input,identityVerified:false},env,fetcher)).rejects.toThrow('IDENTITY_PROOF_REQUIRED');
  const result=await centralIdentity(input,env,fetcher);expect(result.status).toBe('identity_checked');expect(methods).toEqual(['GET','POST']);
  expect(localSql("select status from famille_private.recovery_requests where id='"+recovery+"'")).toBe('identity_check');
  const again=await login(request,'owner');await close(request,again);
 }finally{await close(request,owner)}
});

test('@transverse shared support registry, private ticket, exact replay and central administrator denial',async({request})=>{
 const owner=await login(request,'owner'),seller=await login(request,'seller'),o=scoped(request,owner),s=scoped(request,seller);
 try{
  const event=randomUUID(),body={action:'support_open',event,subject:'Assistance locale',description:'Mon dossier de recette sans donnée privée'};
  await invoke(request,{...body,org,site},undefined,401);
  await s({...body,site:other},403);
  await s({...body,description:'x'},400);
  const t=await s(body);expect(t).toMatchObject({id:event,status:'open'});expect(await s(body)).toEqual(t);
  await s({...body,subject:'Autre demande'},403);
  expect((await s({action:'support_list'})).map(x=>x.id)).toEqual([event]);
  expect(await o({action:'support_list'})).toEqual([]);
  await o({action:'support_thread',ticket:event},403);
  await o({action:'support_call',ticket:event,operation:'request'},403);
  const queued=await s({action:'support_call',ticket:event,operation:'request',screen:false});expect(queued).toMatchObject({status:'queued',screen_consent:false});
  expect(await s({action:'support_call',ticket:event,operation:'request',screen:false})).toEqual(queued);
  await s({action:'support_call',ticket:event,operation:'offer',sdp:'v=0 fixture'},403);
  expect(await s({action:'support_call',ticket:event,operation:'end'})).toMatchObject({status:'ended'});
  expect(await s({action:'support_call',ticket:event,operation:'read'})).toMatchObject({status:'idle'});
  const m={action:'support_thread',ticket:event,event:randomUUID(),message:'Précision pour mon dossier'};
  const thread=await s(m);expect(thread.messages).toHaveLength(1);expect(await s(m)).toEqual(thread);
  await s({...m,message:'Contenu différent'},403);
  const second=randomUUID();await s({...body,event:second,subject:'Second dossier'});
  await s({...m,ticket:second},403);
  expect((await s({action:'support_thread',ticket:second})).messages).toEqual([]);
  expect((await s({action:'support_thread',ticket:event})).messages).toHaveLength(1);
  expect(Number(localSql("select count(*) from famille_core.support_tickets t join famille_core.applications a on a.id=t.app_id where a.code='grillad' and t.id='"+event+"'"))).toBe(1);
  await invoke(request,{action:'central_overview'},owner,403);
  await invoke(request,{action:'central_overview'},seller,403);
  await s({action:'drive_control',operation:'status'},403);
  expect(await o({action:'drive_control',operation:'status'})).toMatchObject({connected:false,status:'not_connected',last_success:null});
  await o({action:'drive_control',operation:'now'},400);
  await s({action:'backup_export'},403);
  await s({action:'backup_preferences'},403);
  const pref=await o({action:'backup_preferences',frequency:'weekly',minute:360,weekday:1,monthday:1});
  expect(pref).toMatchObject({frequency:'weekly',minute:360,cloud_status:'not_connected',last_success:null});
  expect(await o({action:'backup_preferences'})).toEqual(pref);
  const archive=await o({action:'backup_export'});
  expect(archive).toMatchObject({format:'grillad-business-export-v3',org,site});
  const expectedTables=['items','cash','cash_recounts','preparations','stock_adjustments','sales','cash_receipts','expenses','purchases','targets','dimension_targets','service_policy','service_revisions','daily_summary','attendance_policy','attendance','attendance_corrections','missing_departures','missing_arrivals','notice_preference','notice_read','backup_preferences'];
  expect(Object.keys(archive.tables)).toHaveLength(22);
  expect(Object.keys(archive.tables).sort()).toEqual(expectedTables.sort());
  for(const name of expectedTables){
   expect(Array.isArray(archive.tables[name])).toBe(true);
   for(const row of archive.tables[name])expect(row).toMatchObject({org,site});
  }
  expect(archive.tables.attendance.every(x=>x.photo===null)).toBe(true);
  expect(archive.tables.backup_preferences).toEqual(expect.arrayContaining([expect.objectContaining({org,site,frequency:'weekly',local_minute:360,weekday:1,monthday:1})]));
  expect(Object.keys(archive.tables)).not.toContain('events');
  expect(Object.keys(archive.tables)).not.toContain('drive_connections');
  expect(Object.keys(archive.tables)).not.toContain('drive_states');
  expect(Object.keys(archive.tables)).not.toContain('support_messages');
  await s({action:'referral',operation:'generate'},403);
  const referral=await o({action:'referral',operation:'generate'});
  expect(referral.code).toMatch(/^[0-9A-F]{32}$/);expect(referral.reward_status).toBe('pending_policy');expect(referral.paid_referrals).toBe(0);
  expect(await o({action:'referral',operation:'generate'})).toEqual(referral);
  await o({action:'referral',operation:'attach',code:referral.code},403);
  expect(await o({action:'referral',operation:'list'})).toEqual(referral);
 }finally{await close(request,seller);await close(request,owner)}
});

test('@transverse WebRTC bidirectional synthetic audio and screen-like video actually flow in Chromium',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async()=>{
  const a=new RTCPeerConnection({iceServers:[]}),b=new RTCPeerConnection({iceServers:[]});
  const audioA=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
  let audioB:MediaStream|undefined,display:MediaStream|undefined,timer:any;
  try{
   audioB=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;
   const ctx=canvas.getContext('2d')!;let frame=0;
   const paint=()=>{ctx.fillStyle=frame++%2?'#ffffff':'#ff0000';ctx.fillRect(0,0,160,90)};paint();
   display=canvas.captureStream(12);timer=setInterval(paint,85);
   const receivedA:string[]=[],receivedB:string[]=[];
   a.ontrack=e=>receivedA.push(e.track.kind);b.ontrack=e=>receivedB.push(e.track.kind);
   audioA.getTracks().forEach(t=>a.addTrack(t,audioA));audioB.getTracks().forEach(t=>b.addTrack(t,audioB!));display.getTracks().forEach(t=>a.addTrack(t,display!));
   const waitIce=async(p:RTCPeerConnection)=>{const end=Date.now()+10000;while(p.iceGatheringState!=='complete'&&Date.now()<end)await new Promise(r=>setTimeout(r,50));if(p.iceGatheringState!=='complete')throw Error('ICE timeout')};
   await a.setLocalDescription(await a.createOffer());await waitIce(a);await b.setRemoteDescription(a.localDescription!);
   await b.setLocalDescription(await b.createAnswer());await waitIce(b);await a.setRemoteDescription(b.localDescription!);
   const bytes=async(p:RTCPeerConnection,kind:string)=>{let n=0;(await p.getStats()).forEach(s=>{if(s.type==='inbound-rtp'&&(s.kind===kind||s.mediaType===kind))n+=s.bytesReceived||0});return n};
   const end=Date.now()+20000;let av=0,bv=0,video=0;
   while(Date.now()<end){av=await bytes(a,'audio');bv=await bytes(b,'audio');video=await bytes(b,'video');if(av>0&&bv>0&&video>0)break;await new Promise(r=>setTimeout(r,200))}
   return {av,bv,video,receivedA,receivedB};
  }finally{clearInterval(timer);[audioA,audioB,display].forEach(s=>s?.getTracks().forEach(t=>t.stop()));a.close();b.close()}
 });
 expect(result.receivedA).toContain('audio');expect(result.receivedB).toContain('audio');expect(result.receivedB).toContain('video');expect(result.av).toBeGreaterThan(0);expect(result.bv).toBeGreaterThan(0);expect(result.video).toBeGreaterThan(0);
});

// A real browser switches all three languages, persists the choice and checks authenticated FAQ.
test('@transverse FR EN ff-CM login and FAQ language persistence',async({page})=>{
 const browserEndpoint='https://grillad-local-ci.supabase.co/functions/v1/grillad';
 // Same real local transport as @journey; no mocked authentication or data.
 const forwarding=scopedLocalTransport();await page.route(browserEndpoint,forwarding.handle);
 await page.goto('/');await page.getByRole('combobox',{name:'Langue',exact:true}).selectOption('en');
 await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();await expect(page.locator('html')).toHaveAttribute('lang','en');
 await page.reload();await expect(page.getByRole('combobox',{name:'Language',exact:true})).toHaveValue('en');
 await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('ff-CM');await expect(page.getByRole('heading',{name:'Naatugol e kisal',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Naatu',exact:true})).toBeVisible();
 await page.getByRole('combobox',{name:'Ɗemngal',exact:true}).selectOption('en');
 await page.getByLabel('Username or phone',{exact:true}).fill(accounts.owner.phone);await page.getByLabel('Password',{exact:true}).fill(accounts.owner.password);const loginResponse=page.waitForResponse(r=>r.url()===browserEndpoint&&r.request().method()==='POST'&&r.request().postDataJSON()?.action==='login');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 const response=await loginResponse;expect(response.status(),'real local Auth response').toBe(200);expect((await response.json()).result.user_id).toBe(accounts.owner.id);
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await page.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Support',exact:true}).click();
 await expect(page.getByText('How do I record a payment?',{exact:true})).toBeVisible();await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('ff-CM');await expect(page.getByText('Hol no mi danndata njoɓdi?',{exact:true})).toBeVisible();
 await page.getByRole('combobox',{name:'Ɗemngal',exact:true}).selectOption('fr');await expect(page.getByText('Comment enregistrer un règlement ?',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Déconnexion',exact:true}).click();await expect(page.getByRole('heading',{name:'Connexion',exact:true})).toBeVisible();
 await forwarding.drain();
});

// Responsive shell must stay inside the viewport in all three languages.
test('@transverse responsive professional sign-in and keyboard access',async({page})=>{
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:850});await page.goto('/');
  for(const locale of ['fr','en','ff-CM']){
   await page.locator('header select').selectOption(locale);
   await expect(page.locator('html')).toHaveAttribute('lang',locale);
   await expect(page.locator('.auth-panel h1')).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   const loginPhone=page.locator('.auth-panel form').first().locator('input[name=phone]');
   await expect(loginPhone).toHaveCount(1);await loginPhone.focus();await expect(loginPhone).toBeFocused();
   await page.getByRole('button',{name:translate('Mot de passe oublié',locale),exact:true}).click();const recoveryPhone=page.locator('form[data-auth-stage=recovery] input[name=phone]');await expect(recoveryPhone).toHaveCount(1);await recoveryPhone.focus();await expect(recoveryPhone).toBeFocused();await expect(page.locator('.atelier-photo')).toHaveCount(0);await page.locator('.atelier-return').click();
   await page.getByRole('button',{name:translate('Première connexion avec invitation',locale),exact:true}).click();await expect(page.locator('form[data-auth-stage=invite] input[name=confirm]')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);await page.locator('.atelier-return').click();
  }
 }
});

test('@transverse Atelier fixed original photo, steam pause and reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 const photos=page.locator('.atelier-photo');await expect(photos).toHaveCount(1);
 await expect.poll(async()=>photos.evaluateAll(nodes=>nodes.every(n=>n instanceof HTMLImageElement&&n.complete&&n.naturalWidth>0))).toBe(true);
 expect(await photos.evaluateAll(nodes=>nodes.map(n=>[n.naturalWidth,n.naturalHeight]))).toEqual([[516,387]]);
 await expect(page.locator('.atelier-photo.active')).toHaveCount(1);
 await expect(page.locator('.atelier-photo-control')).toHaveCount(0);await expect(page.locator('.atelier-steam')).toHaveCount(0);
 await page.emulateMedia({reducedMotion:'no-preference'});await expect(page.locator('.atelier-photo-control')).toBeVisible();await expect(page.locator('.atelier-steam')).toBeVisible();await expect(page.locator('.atelier-steam')).toHaveAttribute('aria-hidden','true');await expect(photos).toHaveAttribute('src','/photos/atelier-braise.jpg');await page.waitForTimeout(5200);await expect(photos).toHaveCount(1);await expect(photos).toHaveAttribute('src','/photos/atelier-braise.jpg');await page.locator('.atelier-photo-control').click();await expect(page.locator('.atelier-photo-control')).toHaveAttribute('aria-pressed','true');await expect(page.locator('.atelier-steam')).toHaveCount(0);await expect(photos).toHaveAttribute('src','/photos/atelier-braise.jpg');
});

test('@transverse Atelier invitation mismatch and recovery use distinct screens',async({page})=>{await page.goto('/');await page.locator('header select').selectOption('fr');await page.getByRole('button',{name:'Première connexion avec invitation',exact:true}).click();const f=page.locator('form[data-auth-stage=invite]');await f.locator('[name=invite_request]').fill('test');await f.locator('[name=invite_token]').fill('test');await f.locator('[name=phone]').fill(accounts.owner.phone);await f.locator('[name=password]').fill('abc123');await f.locator('[name=confirm]').fill('different');await f.getByRole('button',{name:'Activer mon compte'}).click();await expect(page.getByRole('status')).toHaveText('Les mots de passe ne correspondent pas.');await page.locator('.atelier-return').click();await expect(page.locator('form[data-auth-stage=login] input[name=password]')).toHaveValue('');});
