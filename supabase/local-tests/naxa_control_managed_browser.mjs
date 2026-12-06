// Actual browser build, synthetic HTTP fixtures only. Provider end-to-end is covered by real-auth CI.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true});
const origin=process.env.CONTROL_BROWSER_ORIGIN??'http://127.0.0.1:4175';
const dual=process.env.CONTROL_DUAL_WORKSPACE==='true';
const passwordOnly=process.env.CONTROL_PASSWORD_ONLY==='true';
const scopedCandidate=process.env.CONTROL_SCOPED_STAFF_CANDIDATE==='true';
const scopedPasswordOnly=scopedCandidate&&process.env.CONTROL_SCOPED_PASSWORD_ONLY==='true';
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await ctx.newPage();
 const app='30000000-0000-4000-8000-000000000001',generation='40000000-0000-4000-8000-000000000001',factor='50000000-0000-4000-8000-000000000001';
 const temporary='Fixture-only-Temp123!',personal='Fixture-only-Personal456!';
 let state='temporary',actor='staff',rotations=0,verified=0,logoutCount=0,workspaceCalls=0;
 const ticket='60000000-0000-4000-8000-000000000001',thread='60000000-0000-4000-8000-000000000002';let ticketState='open',replies=0,grantActive=false,grantRevision=null,missingAdminFactor=false;const now='2026-12-06T12:00:00Z';
 await page.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,b=req.method()==='POST'?req.postDataJSON():null;
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  let status=200,data={};
  if(p.endsWith('/token')){actor=b.email.startsWith('admin')?'admin':scopedCandidate&&b.email.startsWith('finance')?'finance':scopedCandidate&&b.email.startsWith('support')?'support':'staff';if(actor==='staff'&&b.password!==(state==='ready'?personal:temporary))status=403;else data={access_token:actor+'-fixture'};}
  else if(p.endsWith('/naxa_control_password_status'))data=actor==='admin'?{state:'legacy',mfa_required:!passwordOnly}:{state,mfa_required:actor!=='staff'&&!scopedPasswordOnly,generation};
  else if(p.endsWith('/naxa_control_mfa_enrollment_allowed'))data=actor!=='staff';
  else if(p.endsWith('/user'))data={factors:missingAdminFactor?[]:[{id:factor,status:'verified',factor_type:'totp',friendly_name:'Fixture'}]};
  else if(p.endsWith('/challenge'))data={id:factor};
  else if(p.endsWith('/verify')){verified++;data={access_token:actor+'-aal2-fixture'};}
  else if(p.endsWith('/logout')){logoutCount++;data={};}
  else if(p.endsWith('/naxa-control-password')){assert.equal(b.action,'rotate');assert.equal(b.generation,generation);assert.equal(b.temporary,temporary);assert.equal(b.password,personal);rotations++;state='ready';data={ok:true};}
  else if(p.endsWith('/naxa_control_dashboard')){workspaceCalls++;if(actor==='admin')data={role:'administrator',applications:[{id:app,display_name:'Fixture',code:'bootik',status:'active'}],accounts:[],organizations:[],decisions:[]};else if(actor==='finance')data={role:'finance',applications:[{id:app,display_name:'Fixture',code:'bootik',status:'active'}],plans:[{id:app,name:'Formule fixture',amount_fcfa:4000,billing_period:'monthly',status:'active'}],subscriptions:[{id:app,organization_id:'Organisation fixture',app_id:app,status:'active',ends_at:now}],payments:[{id:app,app_id:app,expected_amount_fcfa:4000,channel:'fixture',status:'matched'}]};else if(actor==='support')data={role:'support',applications:[{id:app,display_name:'Fixture',code:'bootik',status:'active'}],tickets:[{id:ticket,subject:'Ticket fixture',description:'Description fixture',status:ticketState,updated_at:now}],recoveries:[{id:app,app_code:'bootik',channel:'email',status:'pending',created_at:now}]};else if(state==='ready')data={role:'commercial',applications:[{id:app,display_name:'Fixture',code:'bootik',status:'active'}]};else status=403;}
  else if(p.endsWith('/naxa_control_session_allowed'))data=true;
  else if(p.endsWith('/naxa_control_staff_list'))data=actor==='admin'?[{id:app,display_name:'STAFF Fixture',email:'fixture@example.invalid',status:'pending_identity',role_code:'commercial'},{id:'30000000-0000-4000-8000-000000000002',display_name:'Finance Fixture',email:'finance-fixture@example.invalid',status:'pending_identity',role_code:'finance'},{id:'30000000-0000-4000-8000-000000000003',display_name:'Support Fixture',email:'support-fixture@example.invalid',status:'pending_identity',role_code:'support'}]:[];
  else if(p.endsWith('/naxa_control_staff_scoped_provisionable')){assert.equal(scopedCandidate,true);assert.equal(actor,'admin');data=b.p_request==='30000000-0000-4000-8000-000000000002';}
  else if(p.endsWith('/naxa_control_password_register'))data=[];
  else if(['/naxa_control_crm_list','/naxa_control_kyc_catalog','/naxa_control_kyc_list','/naxa_control_crm_summary','/naxa_control_crm_portfolio'].some(x=>p.endsWith(x)))data=[];
  else if(p.endsWith('/naxa_control_notifications_refresh'))data=0;
  else if(p.endsWith('/naxa_control_notifications_list'))data={items:[],unread:0};
  else if(p.endsWith('/naxa_control_regional_summary'))data=actor==='staff'?{is_manager:false,items:[]}:null;
  else if(p.endsWith('/naxa_control_operator_list'))data=actor==='admin'?[{user_id:app,display_name:'Commercial Fixture',email:'commercial@example.invalid',active:true,role_code:'commercial',region_code:'LT'},...(scopedCandidate&&b.p_query==='Finance Fixture'?[{user_id:thread,display_name:'Finance Fixture',email:'finance-fixture@example.invalid',active:true,role_code:'finance',region_code:'ALL',status:'active'}]:[])]:[];
  else if(p.endsWith('/naxa_control_scoped_staff_grant_snapshot')){assert.equal(actor,'admin');assert.equal(scopedCandidate,true);assert.equal(b.p_user,thread);if(req.headers().authorization!=='Bearer admin-aal2-fixture')status=403;else data={active:grantActive,eligible:true,revision:grantRevision};}
  else if(p.endsWith('/naxa_control_scoped_staff_grant_change')){assert.equal(actor,'admin');assert.equal(b.p_user,thread);assert.equal(req.headers().authorization,'Bearer admin-aal2-fixture');assert.deepEqual(b.p_expected,{active:grantActive,eligible:true,revision:grantRevision});assert.equal(b.p_active,!grantActive);assert.equal(b.p_reason,'Motif de qualification');grantActive=b.p_active;grantRevision=grantActive?'2026-12-06T12:00:01Z':'2026-12-06T12:00:02Z';data=true;}
  else if(p.endsWith('/naxa_control_regional_register'))data=actor==='admin'?[]:null;
  else if(p.endsWith('/naxa_control_staff_admin_snapshot'))data=actor==='admin'?{user_id:app,role:'commercial',active:true,region:'LT',territory:null,apps:[app],manager:null,mandate:null,revision:0}:null;
  else if(p.endsWith('/naxa_control_staff_admin_history'))data=actor==='admin'?[]:null;
  else if(p.endsWith('/naxa_control_integration_inventory'))data=actor==='admin'?{version:1,observed_at:'2026-12-04T00:00:00Z',items:[{product:'WIDEMEET',code:'widemeet',app_id:null,registry_status:'unregistered',native_sources:[{relation:'public.wm_accounts',present:true}],kyc_policy_present:null,central_plan_present:null,ba_mapping_present:null,recent_portfolio_projection:null,native_provision_record_present:null}]}:null;
  else if(p.endsWith('/naxa-control-client-provision')){assert.equal(actor,'admin');assert.equal(req.headers().authorization,passwordOnly?'Bearer admin-fixture':'Bearer admin-aal2-fixture');assert.equal(b.action,'capabilities');data={ok:true,applications:[{code:'naxa-services'}]};}
  else if(p.endsWith('/naxa_control_billing_reconciliation'))data=actor==='finance'?[{intent_id:app,product:'Fixture',expected_amount_fcfa:4000,reconciliation_status:'payment_unconfirmed',subscription_status:'active'}]:[];
  else if(p.endsWith('/naxa_control_ba_commissions'))data=actor==='finance'?[{intent_id:app,product:'Fixture',tier:'access',base_fcfa:'4000',discount_fcfa:'500',received_fcfa:'3500',commission_fcfa:'300',recorded_at:now}]:[];
  else if(p.endsWith('/naxa_control_ticket_transition')){assert.equal(actor,'support');assert.equal(b.p_ticket,ticket);assert.equal(b.p_expected,'open');assert.equal(b.p_next,'in_progress');ticketState=b.p_next;data=true;}
  else if(p.endsWith('/naxa_control_chat_agent')){assert.equal(actor,'support');const msgs=[{id:ticket,sender:'visitor',body:'Bonjour fixture',created_at:now}];if(b.p_action==='list')data=[{id:thread,product:'bootik',updated_at:now}];else{assert.equal(b.p_thread,thread);if(b.p_action==='reply'){assert.equal(b.p_body,'Réponse fixture');replies++;}data=replies?[...msgs,{id:thread,sender:'support',body:'Réponse fixture',created_at:now}]:msgs;}}
  else status=403;
  await route.fulfill({status,headers,body:JSON.stringify(data)});
 });
 async function login(email,password){await page.getByLabel('Identifiant').fill(email);await page.getByLabel('Mot de passe',{exact:true}).fill(password);await page.getByRole('button',{name:'Se connecter',exact:true}).click();}
 await page.goto(origin+(dual&&process.env.CONTROL_STAFF_DEFAULT!=='true'?'/?workspace=staff':'/'));
 if(dual){const back=page.getByRole('link',{name:'Espace création LOYABLE',exact:true});await back.waitFor();assert.equal(await back.getAttribute('href'),process.env.CONTROL_STAFF_DEFAULT==='true'?'?workspace=loyable':'./');}
 await login('staff@example.invalid',temporary);
 await page.getByRole('heading',{name:'Choisissez votre mot de passe personnel'}).waitFor();
 assert.equal(workspaceCalls,0);
 assert.equal(await page.getByLabel('Code de sécurité').count(),0);
 await page.getByLabel('Mot de passe provisoire',{exact:true}).fill(temporary);
 await page.getByLabel('Nouveau mot de passe (12 caractères minimum)',{exact:true}).fill(personal);
 await page.getByLabel('Confirmez le nouveau mot de passe',{exact:true}).fill('Different-value-123!');
 assert.equal(await page.getByRole('button',{name:'Modifier et se reconnecter'}).isDisabled(),true);
 await page.getByLabel('Confirmez le nouveau mot de passe',{exact:true}).fill(personal);
 await page.getByRole('button',{name:'Modifier et se reconnecter'}).click();
 await page.getByText('Mot de passe modifié. Reconnectez-vous avec votre mot de passe personnel.',{exact:true}).waitFor();
 assert.equal(rotations,1);assert.equal(logoutCount,0);
 await login('staff@example.invalid',personal);await page.getByRole('button',{name:'Mes applications',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Comptes internes',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Créer un compte client',exact:true}).count(),0);
 if(process.env.STAFF_WORKSPACE==='true'){
  await page.getByRole('button',{name:'Reporting CRM',exact:true}).click();await page.getByRole('heading',{name:'Reporting CRM',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Enregistrer l’action'}).isDisabled(),true);
  await page.getByRole('button',{name:'Compliance',exact:true}).click();await page.getByText('Aucune politique KYC approuvée accessible. Création indisponible.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Portefeuille clients',exact:true}).click();await page.getByText('Aucune projection canonique disponible. Ce résultat ne signifie pas zéro client.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Notifications',exact:true}).click();await page.getByText('Aucune notification pertinente disponible.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Commissions BA',exact:true}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Raccordement des solutions',exact:true}).count(),0);
  await page.getByRole('button',{name:'Supervision régionale',exact:true}).click();
  await page.getByText('Aucun mandat régional attribué.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Organisation régionale',exact:true}).count(),0);
 }else assert.equal(await page.getByRole('button',{name:'Reporting CRM',exact:true}).count(),0);
 assert.equal(verified,0);
 await page.getByRole('button',{name:'Mes objectifs',exact:true}).click();
 await page.getByRole('heading',{name:'Objectifs commerciaux mensuels'}).waitFor();
 await page.getByText('155 ventes',{exact:true}).waitFor();
 assert.equal(await page.getByRole('row').filter({hasText:'NAXA+'}).count(),1);
 assert.equal(await page.getByText('20 prospects qualifiés',{exact:true}).count(),1);
 await page.getByRole('button',{name:'Déconnexion',exact:true}).click();
 await login('admin@example.invalid',temporary);
 if(passwordOnly){await page.getByRole('button',{name:'Comptes internes',exact:true}).waitFor();assert.equal(await page.getByLabel('Code de sécurité').count(),0);}
 else{await page.getByLabel('Code de sécurité').fill('123456');await page.getByRole('button',{name:'Vérifier'}).click();}
 if(process.env.STAFF_WORKSPACE==='true'){
  if(process.env.CONTROL_INTEGRATION_READS!=='false'){
  await page.getByRole('button',{name:'Raccordement des solutions',exact:true}).click();
  await page.getByText('Non inscrite',{exact:true}).waitFor();
  }else{assert.equal(await page.getByRole('button',{name:'Raccordement des solutions',exact:true}).count(),0);}
  if(process.env.CONTROL_INTEGRATION_READS!=='false'||process.env.CONTROL_FINANCIAL_READS==='true'){
  await page.getByRole('button',{name:'Diagnostic abonnements',exact:true}).click();
  await page.getByText('Aucune intention accessible dans ce registre. Les produits non raccordés ne sont pas comptabilisés.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Commissions BA',exact:true}).click();
  await page.getByText('Aucune commission accessible dans ce registre candidat.',{exact:true}).waitFor();
  }else{for(const name of ['Diagnostic abonnements','Commissions BA'])assert.equal(await page.getByRole('button',{name,exact:true}).count(),0);}
  if(process.env.CONTROL_NATIVE_CLIENTS==='true'){
   await page.getByRole('button',{name:'Créer un compte client',exact:true}).click();
   await page.getByRole('heading',{name:'Création de comptes clients',exact:true}).waitFor();
   await page.getByRole('list',{name:'Disponibilité des créations natives'}).getByText('NAXA Services — Ouverte à la création',{exact:true}).waitFor();
   const availability=page.getByRole('list',{name:'Disponibilité des créations natives'});
   for(const name of ['BOOTIK','ZIPPLE','GrillaD','LOYABLE'])await availability.getByText(new RegExp('^'+name+' — Non ouverte')).waitFor();
   assert.equal(await availability.getByText(/Non ouverte/).count(),4);
  }
  await page.getByRole('button',{name:'Affectations et historique',exact:true}).click();
  await page.getByRole('option',{name:'Commercial Fixture — commercial'}).waitFor({state:'attached'});
  await page.getByRole('combobox',{name:'Collaborateur',exact:true}).selectOption(app);
  await page.getByRole('heading',{name:'Historique des affectations et mandats'}).waitFor();
  assert.equal(await page.getByRole('button',{name:"Enregistrer l'affectation",exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Organisation régionale',exact:true}).click();
  await page.getByRole('option',{name:'Commercial Fixture'}).waitFor({state:'attached'});
  await page.getByRole('combobox',{name:'Responsable',exact:true}).selectOption(app);
  assert.equal(await page.getByRole('button',{name:'Enregistrer le mandat',exact:true}).isDisabled(),true);
  await page.getByLabel('LT',{exact:true}).check();
  assert.equal(await page.getByRole('button',{name:'Enregistrer le mandat',exact:true}).isDisabled(),true);
  await page.getByLabel('CE',{exact:true}).check();
  assert.equal(await page.getByRole('button',{name:'Enregistrer le mandat',exact:true}).isDisabled(),false);
 }
 await page.getByRole('button',{name:'Comptes internes',exact:true}).click();await page.getByRole('heading',{name:'Comptes internes',exact:true}).waitFor();
 assert.equal(verified,passwordOnly?0:1);assert.equal(await page.getByRole('button',{name:'Reporting CRM',exact:true}).count(),process.env.STAFF_WORKSPACE==='true'?1:0);
 const blocked=page.getByRole('region',{name:'Demandes en attente de qualification'});
 if(scopedCandidate){await page.getByText('Finance Fixture — finance-fixture@example.invalid',{exact:true}).waitFor();assert.equal(await blocked.getByText(/Finance Fixture/).count(),0);}else await blocked.getByText(/Finance Fixture.*création non disponible/).waitFor();
 await blocked.getByText(/Support Fixture.*création non disponible/).waitFor();
 assert.equal(await blocked.getByRole('button').count(),0);
 assert.equal(await page.getByRole('button',{name:'Créer le compte',exact:true}).count(),scopedCandidate?2:1);
 console.log('MY_NAXA_STAFF_BLOCKED_QUEUE_BROWSER_PASS');
 await page.getByRole('button',{name:'Créer le compte',exact:true}).first().click();
 await page.getByLabel('Mot de passe provisoire',{exact:true}).fill('é'.repeat(37));
 await page.getByLabel('Confirmer',{exact:true}).fill('é'.repeat(37));
 assert.equal(await page.getByRole('button',{name:'Confirmer',exact:true}).isDisabled(),true);
 await page.getByLabel('Mot de passe provisoire',{exact:true}).fill(temporary);
 await page.getByLabel('Confirmer',{exact:true}).fill('Different-value-123!');
 await page.getByText('Les mots de passe ne correspondent pas.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Actualiser',exact:true}).last().click();
 await page.getByRole('button',{name:'Créer le compte',exact:true}).first().waitFor();
 assert.equal(await page.getByLabel('Mot de passe provisoire',{exact:true}).count(),0);
 assert.equal(rotations,1);
 if(scopedCandidate){
  console.log('MY_NAXA_SCOPED_STAFF_CANDIDATE_QUEUE_BROWSER_PASS');
  await page.getByRole('button',{name:'Accès STAFF',exact:true}).click();
  if(passwordOnly){
   await page.getByLabel('Rechercher par nom, email ou identifiant').fill('Finance Fixture');await page.getByRole('button',{name:'Rechercher / actualiser',exact:true}).click();
   await page.getByRole('button',{name:'Autorisation sans MFA',exact:true}).click();await page.getByText('Autorisation indisponible ou accès refusé.',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Accorder l’autorisation',exact:true}).count(),0);
   missingAdminFactor=true;await page.getByRole('button',{name:'Vérifier mon identité pour les autorisations',exact:true}).click();await page.getByText('Aucun authentificateur vérifié. Une inscription sécurisée préalable est nécessaire pour gérer les autorisations.',{exact:true}).waitFor();assert.equal(await page.getByLabel('Code de sécurité').count(),0);assert.equal(verified,0);assert.equal(await page.getByRole('button',{name:'Accès STAFF',exact:true}).count(),1);missingAdminFactor=false;
   await page.getByRole('button',{name:'Vérifier mon identité pour les autorisations',exact:true}).click();await page.getByLabel('Code de sécurité').fill('123456');await page.getByRole('button',{name:'Vérifier'}).click();
   await page.getByRole('button',{name:'Accès STAFF',exact:true}).click();assert.equal(verified,1);
   console.log('MY_NAXA_SCOPED_ADMIN_STEP_UP_BROWSER_PASS');
  }
  await page.getByLabel('Rechercher par nom, email ou identifiant').fill('Finance Fixture');await page.getByRole('button',{name:'Rechercher / actualiser',exact:true}).click();
  await page.getByRole('button',{name:'Autorisation sans MFA',exact:true}).click();await page.getByText('Autorisation non accordée.',{exact:true}).waitFor();
  await page.getByLabel('Motif').fill('Motif de qualification');await page.getByRole('button',{name:'Accorder l’autorisation',exact:true}).click();await page.getByText('Autorisation modifiée. Nouvelle connexion requise.',{exact:true}).waitFor();assert.equal(grantActive,true);
  await page.getByRole('button',{name:'Autorisation sans MFA',exact:true}).click();await page.getByText('Autorisation active.',{exact:true}).waitFor();await page.getByLabel('Motif').fill('Motif de qualification');await page.getByRole('button',{name:'Retirer l’autorisation',exact:true}).click();await page.getByText('Autorisation modifiée. Nouvelle connexion requise.',{exact:true}).waitFor();assert.equal(grantActive,false);
  console.log('MY_NAXA_SCOPED_GRANT_GOVERNANCE_BROWSER_PASS');
  await page.getByRole('button',{name:'Déconnexion',exact:true}).click();
  await login('finance@example.invalid',personal);
  if(!scopedPasswordOnly){await page.getByLabel('Code de sécurité').fill('123456');await page.getByRole('button',{name:'Vérifier'}).click();}
  await page.getByText('Formule fixture',{exact:true}).waitFor();
  for(const name of ['Comptes internes','Livechat','Tickets','Compliance','Créer un compte client'])assert.equal(await page.getByRole('button',{name,exact:true}).count(),0);
  await page.getByRole('button',{name:'Abonnements',exact:true}).click();await page.getByText('Organisation fixture',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Paiements',exact:true}).click();await page.getByText('4000',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Diagnostic abonnements',exact:true}).click();await page.getByText('Paiement non confirmé',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Commissions BA',exact:true}).click();await page.getByText('300',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Déconnexion',exact:true}).click();
  await login('support@example.invalid',personal);
  if(!scopedPasswordOnly){await page.getByLabel('Code de sécurité').fill('123456');await page.getByRole('button',{name:'Vérifier'}).click();}
  await page.getByRole('heading',{name:'Conversations du portail NAXA.CM'}).waitFor();
  for(const name of ['Comptes internes','Paiements','Diagnostic abonnements','Commissions BA','Compliance'])assert.equal(await page.getByRole('button',{name,exact:true}).count(),0);
  await page.getByRole('list',{name:'Conversations'}).getByRole('button').click();
  await page.getByText('Bonjour fixture',{exact:true}).waitFor();await page.getByLabel('Réponse').fill('Réponse fixture');await page.getByRole('button',{name:'Envoyer',exact:true}).click();await page.getByText('Réponse fixture',{exact:true}).waitFor();assert.equal(replies,1);
  await page.getByRole('button',{name:'Tickets',exact:true}).click();await page.getByText('Ticket fixture',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Traiter',exact:true}).click();await page.getByLabel('Motif').fill('Qualification ticket fixture');
  await page.getByRole('button',{name:'Confirmer',exact:true}).click();await page.getByText('Ticket actualisé.',{exact:true}).waitFor();assert.equal(ticketState,'in_progress');
  await page.getByRole('button',{name:'Récupération',exact:true}).click();await page.getByText('email',{exact:true}).waitFor();
  assert.equal(verified,scopedPasswordOnly?1:3);
  if(scopedPasswordOnly){assert.equal(await page.getByLabel('Code de sécurité').count(),0);console.log('MY_NAXA_SCOPED_STAFF_PASSWORD_ONLY_BROWSER_PASS');}
  console.log('MY_NAXA_SCOPED_STAFF_BUSINESS_BROWSER_PASS');
 }
 console.log('MANAGED_STAFF_BROWSER_PASS: forced password change, staff scope, admin MFA and restricted release');
}finally{await browser.close()}
