import test from 'node:test';
import assert from 'node:assert/strict';
import {registerMyNaxaAndroidRehearsal} from './my-naxa-android-rehearsal.mjs';
import {createServer} from 'node:http';
import {createServer as createHttpsServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {promisify} from 'node:util';
import {randomUUID,randomBytes,createHmac,createHash} from 'node:crypto';
import {execFile,execFileSync} from 'node:child_process';
import {createFixedRpcPool} from './fixed-rpc-pool.mjs';
import catalog from './native-query-catalog.mjs';
import {createBootikService,verifier} from './service.mjs';
import {createEdgeHandler} from './edge-handler.mjs';
import {bootikLegalDocuments} from './legal-documents.mjs';
const endpoint='http://127.0.0.1:3000', origin='https://bootik-d7k.pages.dev', production='https://idupfjbkwjcavyisxteo.supabase.co';
const secret=process.env.F01_JWT_SECRET;
if(!secret||secret.length<32)throw Error('ISOLATED_JWT_SECRET_REQUIRED');
function jwt(role){const b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');const data=b({alg:'HS256',typ:'JWT'})+'.'+b({role,exp:Math.floor(Date.now()/1000)+600});return data+'.'+createHmac('sha256',secret).update(data).digest('base64url');}
const psql=sql=>execFileSync('psql',['-h','127.0.0.1','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-Atq'],{input:sql,encoding:'utf8',env:{...process.env,PGPASSWORD:'test'}}).trim();
const service=jwt('service_role'), calls=[];
const fetcher=(url,options)=>{const u=new URL(url);assert.equal(u.origin,production);assert.match(u.pathname,/^\/rest\/v1\/rpc\/bootik_rpc_bk_r\d{3}$/);calls.push(u.pathname.split('/').at(-1));return fetch(endpoint+u.pathname.replace('/rest/v1',''),options);};
const runtime=createFixedRpcPool({role:'runtime',catalog,url:production,service,fetcher}), security=createFixedRpcPool({role:'security',catalog,url:production,service,fetcher});
const a=psql('select app_id from bootik.bk_app_registration;');
assert.match(a,/^[a-f0-9-]{36}$/);
const activationKey=randomBytes(32).toString('hex'), code='123456', password='nouveau9', alias='bk-f01-fixture', newAlias='BK-F01-PERSONNEL';
const org=randomUUID(),u=randomUUID(),site=randomUUID(),other=randomUUID(),activity=randomUUID();
const salt=randomBytes(16).toString('hex');const hash=await verifier(createHmac('sha256',Buffer.from(activationKey,'hex')).update('bootik-activation-v2:'+salt+':'+code).digest('hex'),salt);
psql("begin; insert into auth.users(id) values('"+u+"'); insert into bootik.bk_organizations(organization_id,app_id,display_name) values('"+org+"','"+a+"','F01 fixture'); insert into bootik.bk_locations(id,organization_id,app_id,display_name) values('"+site+"','"+org+"','"+a+"','Site'),('"+other+"','"+org+"','"+a+"','Foreign site'); insert into bootik.bk_members values('"+org+"','"+a+"','"+u+"','promoteur',true); insert into bootik.bk_member_sites values('"+org+"','"+a+"','"+u+"','"+site+"'); insert into bootik.bk_credentials values('"+org+"','"+a+"','"+u+"','"+alias+"','"+salt+"','"+hash+"'); insert into bootik.bk_password_controls(organization_id,app_id,user_id,version,requires_change,activation_expires_at) values('"+org+"','"+a+"','"+u+"',1,true,clock_timestamp()+interval '10 minutes'); insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values('"+activity+"','"+a+"','"+org+"','retailer','boutique','Fixture','active'); insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values('"+a+"','"+org+"','"+activity+"','"+site+"'); commit;");
const handler=createBootikService(runtime,{enableB2BDeliveryDocs:true,securityDb:security,activationKey,legalDocuments:bootikLegalDocuments,requireLegalDocuments:true,authThrottle:async identifier=>(await runtime.query('select bootik.bk_edge_auth_attempt($1) as allowed',[parseInt(createHash('sha256').update(identifier).digest('hex').slice(0,4),16)%4096])).rows[0]?.allowed===true});
const edge=createEdgeHandler({enabled:true,origin,getService:async()=>handler});
const android=process.env.BOOTIK_B2B_CONNECTED==='1';
const serverFactory=android?handler=>createHttpsServer({cert:readFileSync(process.env.BOOTIK_B2B_CERT),key:readFileSync(process.env.BOOTIK_B2B_KEY)},handler):createServer;
const server=serverFactory(async(req,res)=>{try{const chunks=[];for await(const chunk of req)chunks.push(chunk);const response=await edge(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch{res.writeHead(500);res.end();}});
server.listen(android?18443:0,'127.0.0.1');await once(server,'listening');const address=(android?'https://127.0.0.1:':'http://127.0.0.1:')+server.address().port+'/functions/v1/bootik-gateway/';
async function call(route,body,token,requestOrigin=origin){const res=await fetch(address+route,{method:'POST',headers:{'content-type':'application/json',origin:requestOrigin,...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify({app_id:'BOOTIK',...body})});return {status:res.status,body:res.status===204?null:await res.json()};}
const login=(identifier,password)=>call('login',{identifier,password,installation_id:randomUUID(),platform:'test',remember_device:true});
test('PostgREST real JWT ACL, private schema denied, RPC response shape',async()=>{const path=endpoint+'/rpc/bootik_rpc_bk_r122';for(const token of [null,jwt('authenticated')]){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify({p1:'absent'})});assert.ok([401,403,404].includes(r.status),'negative ACL '+r.status);}const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+service},body:JSON.stringify({p1:'absent'})});assert.equal(r.status,200);assert.deepEqual(await r.json(),[]);const priv=await fetch(endpoint+'/rpc/bk_r122',{method:'POST',headers:{'content-type':'application/json','content-profile':'bootik_rpc_private',authorization:'Bearer '+service},body:JSON.stringify({p1:'absent'})});assert.ok(!priv.ok);});
test('HTTP Identity V2 temporary login, setup, old alias revoked and site isolation',async()=>{assert.equal((await call('login',{identifier:alias,password:code,installation_id:randomUUID(),platform:'test'},null,'https://invalid.example')).status,403);assert.equal((await login(alias,'000000')).status,401);const first=await login(alias,code);assert.equal(first.status,200,JSON.stringify(first.body));assert.equal(first.body.require_password_change,true);assert.equal(first.body.refresh_token,undefined);assert.equal(first.body.offline_until,first.body.server_now);const token=first.body.access_token;assert.equal((await call('operation',{site_id:site,action:'catalog',payload:{}},token)).status,403);assert.equal((await login(alias,code)).status,401);assert.equal((await call('change-password',{identifier:newAlias,password,confirmation:password},token)).status,204);assert.equal((await login(alias,password)).status,401);assert.equal((await call('onboarding-state',{},token)).status,401);const personal=await login(newAlias,password);assert.equal(personal.status,200,JSON.stringify(personal.body));assert.ok(personal.body.refresh_token);const t=personal.body.access_token;const state=await call('onboarding-state',{},t);assert.equal(state.status,200);for(const doc of state.body.documents){assert.equal((await call('onboarding-step',{step:'legal',kind:doc.kind,version:doc.version,sha256:doc.sha256,locale:doc.locale,accepted:true},t)).status,200);}assert.equal((await call('onboarding-step',{step:'discovery'},t)).status,200);assert.equal((await call('onboarding-step',{step:'tour'},t)).status,200);assert.equal((await call('operation',{site_id:other,action:'catalog',payload:{}},t)).status,403);assert.equal((await call('operation',{site_id:site,action:'trial',payload:{universe:'retailer',plan:'access'}},t)).status,200);assert.equal((await call('operation',{site_id:site,action:'catalog',payload:{}},t)).status,200);assert.equal((await call('operation',{site_id:site,action:'stock-health',payload:{}},t)).status,200);assert.equal((await call('logout',{},t)).status,204);assert.equal((await call('operation',{site_id:site,action:'catalog',payload:{}},t)).status,401);for(const id of ['114','115','121','122','129'])assert.ok(calls.includes('bootik_rpc_bk_r'+id),'RPC not traversed '+id);});
test('HTTP B2B: real order, assigned route, proof and immutable internal document via RPC 130',async()=>{
 const fixturePassword='Finance12Safe';
 async function makeOrg(universe,profile){
  const organization=randomUUID(),location=randomUUID(),activity=randomUUID();
  psql(`begin;
   insert into bootik.bk_organizations(organization_id,app_id,display_name) values('${organization}','${a}','B2B Test');
   insert into bootik.bk_locations(id,organization_id,app_id,display_name) values('${location}','${organization}','${a}','Test location');
   insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values('${activity}','${a}','${organization}','${universe}','${profile}','Test activity','active');
   insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values('${a}','${organization}','${activity}','${location}');
   commit;`);
  return {organization,location,activity,universe};
 }
 async function makeActor(ctx,{role='promoteur',functionCode=null}={}){
  const member=randomUUID(),identifier='bk-b2b-'+randomBytes(6).toString('hex'),salt=randomBytes(16).toString('hex');
  const hash=await verifier(fixturePassword,salt);
  psql(`begin;
   insert into auth.users(id) values('${member}');
   insert into bootik.bk_members(organization_id,app_id,user_id,role,active) values('${ctx.organization}','${a}','${member}','${role}',true);
   insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values('${ctx.organization}','${a}','${member}','${ctx.location}');
   insert into bootik.bk_credentials values('${ctx.organization}','${a}','${member}','${identifier}','${salt}','${hash}');
   ${functionCode?`insert into bootik.bk_member_functions(organization_id,app_id,user_id,function_code) values('${ctx.organization}','${a}','${member}','${functionCode}');`:''}
   commit;`);
  const conn=await login(identifier,fixturePassword);
  assert.equal(conn.status,200,'login '+JSON.stringify(conn.body)); const token=conn.body.access_token;
  const state=await call('onboarding-state',{},token);
  assert.equal(state.status,200,'onboarding '+JSON.stringify(state.body));
  for(const doc of state.body.documents) assert.equal((await call('onboarding-step',{step:'legal',kind:doc.kind,version:doc.version,sha256:doc.sha256,locale:doc.locale,accepted:true},token)).status,200,'legal');
  for(const step of ['discovery','tour'])assert.equal((await call('onboarding-step',{step},token)).status,200,step);
  const op=async(action,args,site=ctx.location)=>call('operation',{site_id:site,action,payload:{activity_id:ctx.activity,...args}},token);
  return {member,op,token,ctx};
 }
 const buyerCtx=await makeOrg('retailer','boutique');
 const sellerCtx=await makeOrg('distributor','alimentaire_fmcg');
 // The fixture exercises three distinct installations without weakening the product's device limits.
 psql(`insert into bootik.bk_site_device_policy(organization_id,app_id,location_id,max_devices) values('${sellerCtx.organization}','${a}','${sellerCtx.location}',3);`);
 const buyer=await makeActor(buyerCtx), seller=await makeActor(sellerCtx);
 async function ok(r,msg){const x=await r;assert.equal(x.status,200,msg+' '+JSON.stringify(x.body));assert.equal(x.body.state,'acknowledged');return x.body.result;}
 for(const [actor,ctx] of [[buyer,buyerCtx],[seller,sellerCtx]])await ok(actor.op('trial',{universe:ctx.universe,plan:'access'}),'test trial');
 const driver=await makeActor(sellerCtx,{role:'staff',functionCode:'delivery'});
 const other=await makeActor(sellerCtx,{role:'staff',functionCode:'delivery'});
 const invitation=await ok(buyer.op('network-invitation',{kind:'issue',family:'dry_food',request_id:randomUUID()}),'issue');
 await ok(seller.op('network-invitation',{kind:'claim',code:invitation.code}),'claim');
 const {link_id}=await ok(buyer.op('network-invitation',{kind:'approve',invitation_id:invitation.id}),'approve link');
 const barcode='LOCAL-'+randomUUID();
 function newBalance(ctx,qty){const item=randomUUID(),balance=randomUUID();
  psql(`begin;
   insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,barcode,display_name,base_unit_code) values('${item}','${a}','${ctx.organization}','${ctx.activity}','TEST','${barcode}','Test carton','unit');
   insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values('${a}','${ctx.organization}','${ctx.activity}','${item}','unit','base',1);
   insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values('${balance}','${a}','${ctx.organization}','${ctx.activity}','${ctx.location}','${item}',${qty});
   commit;`);return balance;
 }
 const sellerBalance=newBalance(sellerCtx,8),buyerBalance=newBalance(buyerCtx,0);
 const offer=await ok(seller.op('network-trade',{kind:'publish',link_id,balance_id:sellerBalance,price_fcfa:'285',request_id:randomUUID()}),'publish');
 const submitted=await ok(buyer.op('network-trade',{kind:'submit',link_id,exposure_id:offer.id,balance_id:buyerBalance,price_fcfa:'285',quantity:'2',request_id:randomUUID()}),'submit');
 const order_id=submitted.id, route_id=randomUUID();
 const trade=(actor,kind,more={})=>actor.op('network-trade',{kind,order_id,request_id:randomUUID(),...more});
 const doc=(actor,kind,more={})=>actor.op('network-delivery-document',{kind,order_id,route_id,...more});
 const initialHeader=await ok(buyer.op('network-delivery-document',{kind:'document-profile-read'}),'registered name fallback');
 assert.ok(initialHeader.header.display_name);
 assert.equal((await buyer.op('network-delivery-document',{kind:'document-profile-save',header:{logo_base64:'https://invalid.example/image.png'}})).status,400);
 assert.equal((await buyer.op('network-delivery-document',{kind:'document-profile-save',header:{organization_id:sellerCtx.organization}})).status,400);
 await ok(buyer.op('network-delivery-document',{kind:'document-profile-save',header:{display_name:'Commerce test',niu:'NIU-fixture',purchase_order_label:'bon_achat'}}),'configure buyer header');
 const issue=(actor,type,event_id)=>actor.op('network-delivery-document',{kind:'logistics-issue',order_id,document_type:type,request_id:randomUUID(),...(event_id?{event_id}:{})});
 const bc=await ok(issue(buyer,'bc'),'buyer order');
 assert.equal(bc.issuer_header.niu,'NIU-fixture');assert.equal(bc.issuer_header.purchase_order_label,'bon_achat');
 assert.equal(bc.lines[0].quantity,'2.000000');assert.equal(bc.fiscal,false);
 await ok(buyer.op('network-delivery-document',{kind:'document-profile-save',header:{display_name:'Commerce renommé'}}),'update header after issuance');
 assert.deepEqual(await ok(issue(buyer,'bc'),'frozen order replay'),bc);
 const ba=await ok(issue(buyer,'ba'),'buyer internal authorization');
 assert.notEqual(ba.document_no,bc.document_no);
 const confirmation=(actor,kind,document,extra={})=>actor.op('network-delivery-document',{kind,order_id,document_no:document.document_no,...extra});
 const unsigned=await ok(confirmation(seller,'logistics-verify',bc),'verify unsigned buyer order');
 assert.equal(unsigned.signature,undefined);assert.equal(unsigned.verification_uri,undefined);assert.equal(unsigned.can_sign,false);
 assert.equal((await confirmation(seller,'logistics-sign',bc)).status,403);
 assert.equal((await confirmation(seller,'logistics-verify',ba)).status,403);
 const stamp='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAEElEQVR4AQEFAPr/AP////8J+wP9o9FJCgAAAABJRU5ErkJggg==';
 await ok(buyer.op('network-delivery-document',{kind:'document-profile-save',header:{display_name:'Commerce renommé',stamp_base64:stamp}}),'configure private stamp');
 assert.equal((await confirmation(buyer,'logistics-sign',bc)).status,400);
 psql(`insert into bootik.bk_member_profiles(organization_id,app_id,user_id,display_name,central_event_id) values('${buyerCtx.organization}','${a}','${buyer.member}','Acheteur Test','${randomUUID()}');`);
 const signed=await ok(confirmation(buyer,'logistics-sign',bc,{use_stamp:true}),'authenticate exact buyer document signature');
 assert.equal(signed.signature.signer_name,'Acheteur Test');
 assert.ok(signed.signature.signed_at);assert.equal(signed.signature.stamp_base64,stamp);assert.equal(signed.can_sign,false);
 assert.equal(signed.verification_uri,'bootik://verification/bon/'+order_id+'/'+bc.document_no);
 assert.equal(signed.issuer_header.stamp_base64,undefined);
 assert.deepEqual(await ok(confirmation(seller,'logistics-verify',bc),'authorized seller verifies signed buyer order'),{...signed,can_upload_paper:false});
 assert.equal((await confirmation(other,'logistics-verify',bc)).status,403);
 await ok(buyer.op('network-delivery-document',{kind:'document-profile-save',header:{display_name:'Commerce renommé'}}),'remove editable stamp');
 assert.deepEqual(await ok(confirmation(buyer,'logistics-sign',bc),'replay preserves original signature and stamp'),signed);
 assert.equal((await confirmation(seller,'logistics-paper-upload',bc,{image_base64:stamp})).status,403);
 assert.equal((await confirmation(buyer,'logistics-paper-upload',bc,{image_base64:'https://invalid.example/doc'})).status,400);
 const withPaper=await ok(confirmation(buyer,'logistics-paper-upload',bc,{image_base64:stamp}),'deposit signed paper copy');
 assert.equal(withPaper.can_upload_paper,false);assert.deepEqual(withPaper.signature,signed.signature);
 assert.equal(withPaper.image_base64,undefined);
 assert.equal(withPaper.paper_copy.sha256,createHash('sha256').update(Buffer.from(stamp,'base64')).digest('hex'));
 assert.deepEqual(await ok(confirmation(buyer,'logistics-paper-upload',bc,{image_base64:stamp}),'paper replay'),withPaper);
 assert.equal((await confirmation(other,'logistics-paper-read',bc)).status,403);
 const scan=await ok(confirmation(seller,'logistics-paper-read',bc),'seller reads scoped paper copy');
 assert.equal(scan.document_no,bc.document_no);assert.equal(scan.order_id,order_id);assert.equal(scan.image_base64,stamp);
 assert.equal((await ok(confirmation(seller,'logistics-verify',bc),'verify excludes scan bytes')).image_base64,undefined);

 assert.equal((await ok(confirmation(buyer,'logistics-sign',ba),'sign privately without stamp')).signature.stamp_base64,undefined);

 assert.equal((await issue(seller,'bc')).status,403);
 assert.equal((await issue(seller,'ba')).status,403);
 assert.equal((await ok(doc(seller,'order-documents'),'seller visible orders')).logistics_documents.some(x=>x.document_type==='ba'),false);
 assert.equal((await ok(doc(buyer,'order-documents'),'buyer visible orders')).logistics_documents.some(x=>x.document_type==='ba'),true);
 await ok(trade(seller,'approve'),'approve order');
 await ok(doc(seller,'route-create',{driver_id:driver.member,delivery_date:'2026-12-20',territory:'Zone essai'}),'route');
 const discover=await ok(doc(seller,'route-options'),'authorized route discovery');
 assert.ok(discover.routes.some(x=>x.id===route_id));
 assert.ok(discover.orders.some(x=>x.id===order_id));
 const sameDriver=await ok(doc(driver,'route-options'),'assigned driver discovery');
 assert.deepEqual(sameDriver.routes.map(x=>x.id),[route_id]);
 assert.deepEqual(sameDriver.drivers,[]);assert.deepEqual(sameDriver.orders,[]);
 const otherDriver=await ok(doc(other,'route-options'),'other driver discovery');
 assert.deepEqual(otherDriver.routes,[]);
 assert.equal((await doc(buyer,'route-options')).status,403);
 await ok(doc(seller,'route-add',{position:1}),'route stop');
 assert.equal((await doc(other,'route-view')).status,403);
 assert.equal((await ok(doc(driver,'route-view'),'driver route')).stops[0].order_id,order_id);
 assert.equal((await doc(driver,'proof-register',{receiver:'Personne fiction',received_quantity:'2'})).status,400);
 assert.equal((await doc(seller,'document-issue')).status,400);
 const shipment= randomUUID(), receipt1=randomUUID(), receipt2=randomUUID();
 await ok(trade(seller,'ship',{quantity:'2',request_id:shipment}),'expedition');
 const bl=await ok(issue(seller,'bl',shipment),'seller dispatch evidence');
 assert.equal(bl.lines[0].unit_price_fcfa,undefined); assert.equal(Number(bl.lines[0].quantity),2);
 assert.equal((await issue(buyer,'bl',shipment)).status,403);
 assert.equal((await issue(buyer,'br',shipment)).status,403);
 await ok(trade(buyer,'receive',{quantity:'1',request_id:receipt1}),'partial');
 const br1=await ok(issue(buyer,'br',receipt1),'buyer partial receipt');
 assert.equal(Number(br1.lines[0].quantity),1); assert.equal(br1.event_id,receipt1);
 assert.equal((await doc(driver,'proof-register',{receiver:'Personne fiction',received_quantity:'1'})).status,400);
 await ok(trade(buyer,'receive',{quantity:'1',request_id:receipt2}),'final');
 const br2=await ok(issue(buyer,'br',receipt2),'buyer final receipt');
 assert.notEqual(br2.document_no,br1.document_no);
 assert.equal(Number(br2.lines[0].quantity),1);
 assert.deepEqual(await ok(issue(buyer,'br',receipt1),'partial receipt replay'),br1);
 assert.equal((await doc(seller,'document-issue',{fiscal:true})).status,400);
 assert.equal((await doc(seller,'document-issue-fiscal')).status,400);
 assert.equal(psql(`select count(*) from bootik.bk_b2b_billing_documents where order_id='${order_id}';`),'0');
 assert.equal((await doc(buyer,'document-issue')).status,403);
 const proof={receiver:'Personne fiction',received_quantity:'2'};
 async function screen(actor,method,screenOrder=order_id){
  const session=Buffer.from(JSON.stringify({member:actor.member,token:actor.token,site:actor.ctx.location,activity:actor.ctx.activity,organization:actor.ctx.organization,order:screenOrder})).toString('base64url');
  const cert=readFileSync(process.env.BOOTIK_B2B_CERT).toString('base64');
  let result;
  try{
   result=(await promisify(execFile)('adb',['shell','am','instrument','-w','-r','-e','class','cm.naxa.bootik.BootikB2bConnectedScreenTest#'+method,'-e','bootikB2bConnected','1','-e','bootikB2bSession',session,'-e','bootikB2bCert',cert,'cm.naxa.bootik.test/androidx.test.runner.AndroidJUnitRunner'],{encoding:'utf8',timeout:90000})).stdout;
  }catch{throw Error('BOOTIK connected instrumentation failed to execute');}
  assert.match(result,/^OK \(1 test\)\r?$/m,'Android screen assertion failed: '+method);
  assert.doesNotMatch(result,/FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=|INSTRUMENTATION_ABORTED|Process crashed/);
  console.log('BOOTIK_CONNECTED_SCREEN_PASS '+method);
 }
 if(android){
  await screen(driver,'driverRegistersProofFromTour');
  assert.equal(psql(`select count(*) from bootik.bk_b2b_delivery_proofs where order_id='${order_id}';`),'1');
 }
 const evidence=await ok(doc(driver,'proof-register',proof),'proof');
 assert.deepEqual(await ok(doc(driver,'proof-register',proof),'proof replay'),evidence);
 const document=await ok(doc(seller,'document-issue'),'internal document');
 assert.equal(document.net_amount_fcfa,'570');assert.equal(document.fiscal,false);
 assert.deepEqual(await ok(doc(seller,'document-issue'),'internal document replay'),document);
 if(android){
  await screen(buyer,'retailerReadsNonFiscalDocument');
  await screen(buyer,'retailerReadsUploadedPaperFromAuthorizedDocument');
 }
 const view=await ok(doc(buyer,'order-documents'),'buyer documents');
 assert.deepEqual(view.billing,document);assert.equal(view.proof.receiver,undefined);
 assert.equal((await doc(other,'order-documents')).status,403);
 assert.equal((await call('operation',{site_id:sellerCtx.location,action:'network-delivery-document',payload:{kind:'order-documents',activity_id:sellerCtx.activity,order_id}},null)).status,401);
 const rpcBody=JSON.stringify({p1:sellerCtx.organization,p2:a,p3:seller.member,p4:sellerCtx.location,p5:sellerCtx.activity,p6:{kind:'order-documents',order_id}});
 for(const credential of [null,jwt('authenticated')]){
  const r=await fetch(endpoint+'/rpc/bootik_rpc_bk_r130',{method:'POST',headers:{'content-type':'application/json',...(credential?{authorization:'Bearer '+credential}:{})},body:rpcBody});
  assert.ok([401,403,404].includes(r.status),'negative RPC ACL '+r.status);
 }
 assert.ok(calls.includes('bootik_rpc_bk_r130'),'PostgREST RPC 130 not reached');
 assert.equal(psql(`select count(*) from bootik.bk_trade_settlements where order_id='${order_id}';`),'0');
 assert.equal(psql(`select status from bootik.bk_trade_orders where id='${order_id}';`),'delivered');
 const second=(await ok(buyer.op('network-trade',{kind:'submit',link_id,exposure_id:offer.id,balance_id:buyerBalance,price_fcfa:'285',quantity:'3',request_id:randomUUID()}),'second order')).id;
 await ok(trade(seller,'approve',{order_id:second}),'second approve');
 await ok(trade(seller,'ship',{order_id:second,quantity:'3'}),'second ship');
 const secondReceipt=randomUUID();
 await ok(trade(buyer,'receive',{order_id:second,quantity:'1',request_id:secondReceipt}),'one accepted');
 const refuses={kind:'logistics-discrepancy-report',order_id:second,request_id:randomUUID(),refused_quantity:'1',reason:'Carton endommagé'};
 assert.equal((await seller.op('network-delivery-document',refuses)).status,403);
 if(android){
  await screen(buyer,'retailerRefusesOneUnitAndIssuesTypedReceiptFromAcceptedEvent',second);
  const id=psql(`select discrepancy_id from bootik.bk_b2b_logistics_discrepancies where order_id='${second}';`);
  assert.match(id,/^[0-9a-f-]{36}$/);
  refuses.request_id=id;
  const issued=(await ok(doc(buyer,'order-documents',{order_id:second}),'Android-issued typed BR')).logistics_documents;
  assert.equal(issued.length,1);assert.equal(issued[0].document_type,'br');
  assert.equal(issued[0].event_id,secondReceipt);assert.equal(Number(issued[0].lines[0].quantity),1);
  assert.equal(issued[0].fiscal,false);
 }
 const refused=await ok(buyer.op('network-delivery-document',refuses),'buyer reports or replays genuine refused quantity');
 assert.equal(Number(refused.accepted_to_date),1);assert.equal(Number(refused.shipped_to_date),3);assert.equal(Number(refused.refused_quantity),1);
 assert.equal(refused.status,'refused');
 assert.deepEqual(await ok(buyer.op('network-delivery-document',refuses),'identical refusal replay'),refused);
 assert.equal((await buyer.op('network-delivery-document',{...refuses,reason:'Another reason'})).status,400);
 assert.equal((await buyer.op('network-delivery-document',{...refuses,request_id:randomUUID(),refused_quantity:'2'})).status,400);
 assert.equal((await trade(buyer,'receive',{order_id:second,quantity:'2'})).status,400);
 await ok(trade(buyer,'receive',{order_id:second,quantity:'1'}),'accept one remaining non-refused unit');
 const refusalView=await ok(doc(seller,'order-documents',{order_id:second}),'seller reads actual refusal evidence');
 assert.equal(refusalView.can_report_discrepancy,false);assert.deepEqual(refusalView.logistics_discrepancies,[refused]);
 assert.equal(Number(refusalView.refusable_quantity),0);
 assert.equal(psql(`select count(*) from bootik.bk_b2b_logistics_discrepancies where order_id='${second}';`),'1');
 assert.equal(Number(psql(`select received from bootik.bk_trade_fulfillment where order_id='${second}';`)),2);
 assert.equal(psql(`select status from bootik.bk_trade_orders where id='${second}';`),'partially_delivered');

 if(android){
  const pickerOrder=(await ok(buyer.op('network-trade',{kind:'submit',link_id,exposure_id:offer.id,balance_id:buyerBalance,price_fcfa:'285',quantity:'1',request_id:randomUUID()}),'picker fixture order')).id;
  const pickerBc=await ok(buyer.op('network-delivery-document',{kind:'logistics-issue',order_id:pickerOrder,document_type:'bc',request_id:randomUUID()}),'picker fixture BC');
  const pickerDoc=(actor,kind)=>actor.op('network-delivery-document',{kind,order_id:pickerOrder,document_no:pickerBc.document_no});
  assert.equal(pickerBc.can_upload_paper,true);
  assert.equal(pickerBc.paper_copy,undefined);
  await screen(buyer,'retailerDepositsPaperViaSystemDocumentPicker',pickerOrder);
  const read=await ok(pickerDoc(seller,'logistics-paper-read'),'independent authorized read of Android-picked paper');
  assert.equal(read.order_id,pickerOrder);assert.equal(read.document_no,pickerBc.document_no);
  assert.equal(read.signature,undefined);
  const image=Buffer.from(read.image_base64,'base64');
  assert.deepEqual(image.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
  assert.equal(image.toString('ascii',12,16),'IHDR');
  assert.equal(image.readUInt32BE(16),24);assert.equal(image.readUInt32BE(20),16);
  assert.equal(read.paper_copy.sha256,createHash('sha256').update(image).digest('hex'));
  const metadata=await ok(pickerDoc(buyer,'logistics-verify'),'Android upload remains separate from digital signature');
  assert.equal(metadata.fiscal,false);assert.equal(metadata.can_upload_paper,false);assert.equal(metadata.signature,undefined);
  assert.equal(metadata.image_base64,undefined);
  assert.deepEqual(metadata.paper_copy,read.paper_copy);
  assert.equal((await pickerDoc(other,'logistics-paper-read')).status,403);
 }

});
registerMyNaxaAndroidRehearsal({test,psql,call,verifier,android});
test.after(()=>new Promise(resolve=>server.close(resolve)));
