package cm.naxa.loyable
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.json.JSONObject
import java.security.KeyStore
import java.security.cert.CertificateFactory
import javax.net.ssl.*
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import java.nio.ByteBuffer
import java.util.Base64
import com.google.zxing.*
import com.google.zxing.common.HybridBinarizer

@RunWith(AndroidJUnit4::class)
class RealNativeJourneysTest{
 @get:Rule val rule=createAndroidComposeRule<ComponentActivity>()
 private val args get()=InstrumentationRegistry.getArguments()
 private fun fixture():JSONObject{
  val data=args.getString("loyableFixture");Assume.assumeTrue("Dedicated real-native fixture required",!data.isNullOrBlank());return JSONObject(String(Base64.getDecoder().decode(data),Charsets.UTF_8))
 }
 private fun api(f:JSONObject,offline:()->Boolean={false}):LoyableAuth{
  // Each independent fixture journey represents a separate installation. Do not bypass the five-login server limiter.
  assertTrue(rule.activity.getSharedPreferences("loyable_installation",android.content.Context.MODE_PRIVATE).edit().putString("id",java.util.UUID.randomUUID().toString()).commit())
  val pem=Base64.getDecoder().decode(requireNotNull(args.getString("loyableCert")))
  val cert=CertificateFactory.getInstance("X.509").generateCertificate(pem.inputStream())
  val store=KeyStore.getInstance(KeyStore.getDefaultType()).apply{load(null,null);setCertificateEntry("local-ci-only",cert)}
  val tm=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()).apply{init(store)}
  val ssl=SSLContext.getInstance("TLS").apply{init(null,tm.trustManagers,null)}
  return LoyableAuth(rule.activity,"https://localhost:4444/auth",f.getString("anon")){u->if(offline())throw java.io.IOException("Synthetic transport interruption");(u.openConnection() as HttpsURLConnection).apply{sslSocketFactory=ssl.socketFactory}}
 }
 private fun text(tag:String):String{rule.waitUntil(15000){rule.onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty()};return rule.onNodeWithTag(tag).fetchSemanticsNode().config[SemanticsProperties.Text].joinToString(""){it.text}}
 private fun click(label:String){val matcher=hasText(label) and hasClickAction() and isEnabled();try{rule.waitUntil(15000){rule.onAllNodes(matcher).fetchSemanticsNodes().size==1}}catch(e:Exception){throw AssertionError("Missing enabled action: "+label,e)};rule.onNode(matcher).performScrollTo().assertIsEnabled().performClick()}
 private fun readyTag(tag:String){try{rule.waitUntil(20000){rule.onAllNodes(hasTestTag(tag) and isEnabled()).fetchSemanticsNodes().size==1}}catch(e:Exception){throw AssertionError("Missing enabled node: "+tag,e)}}
 private fun refreshAdvanced(){readyTag("advanced-refresh");rule.onNodeWithTag("advanced-refresh").assertIsEnabled().performScrollTo().performClick();readyTag("advanced-refresh");rule.onNodeWithText("Demande refusée ou indisponible").assertDoesNotExist()}
 private fun advancedTab(i:Int){val tag="advanced-tab-"+i;readyTag(tag);rule.onNodeWithTag(tag).assertIsEnabled().performScrollTo().performClick()}
 private fun fill(tag:String,value:String){rule.onNodeWithTag(tag).performScrollTo().performTextReplacement(value)}
 private fun visible(label:String){try{rule.waitUntil(20000){rule.onAllNodesWithText(label).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("Missing UI label: "+label,e)}}
 private fun totp(seed:String):String{
  val left=30000-System.currentTimeMillis()%30000;if(left<4000)Thread.sleep(left+100)
  val bytes=ArrayList<Byte>();var bits=0;var value=0
  for(ch in seed.uppercase().trimEnd('=')){val n="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch);require(n>=0);value=(value shl 5) or n;bits+=5;if(bits>=8){bytes.add(((value ushr(bits-8)) and 255).toByte());bits-=8}}
  val counter=ByteBuffer.allocate(8).putLong(System.currentTimeMillis()/30000).array()
  val digest=Mac.getInstance("HmacSHA1").apply{init(SecretKeySpec(bytes.toByteArray(),"HmacSHA1"))}.doFinal(counter);val offset=digest.last().toInt() and 15
  return String.format(java.util.Locale.ROOT,"%06d",(ByteBuffer.wrap(digest,offset,4).int and Int.MAX_VALUE)%1000000)
 }


 @Test fun b5OwnerPagesRealJourneys(){
  val f=fixture();val a=f.getJSONObject("architecture");val api=api(f);val v=a.getJSONObject("owner")
  val owner=api.login(v.getString("login"),v.getString("password"),false)
  val ops=listOf("n5_marketplace_search","n5_listing_list","n5_provider_search","n5_maintenance_inbox","n5_mission_list","n5_conversation_list","n5_camera_list")
  ops.forEach{op->assertNotNull(api.b5Page(owner,op,JSONObject()).getJSONArray("rows"))}
  rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){B5Pages(api,owner,"fr")}}}
  visible("Services immobiliers")
  for(label in listOf("Marketplace immobilière","Mes annonces immobilières","Recherche de prestataires","Centre de maintenance","Missions prestataires","Messagerie de mission","Vidéosurveillance NAXA SECURITY")){
   click(label);visible("Rechercher / actualiser");click("Rechercher / actualiser")
   if(label=="Marketplace immobilière"){
    val market=f.getJSONObject("market")
    val listing=market.getString("listing")
    val publicPhotos=api.marketPublicPhoto(listing).getJSONArray("rows")
    assertEquals(1,publicPhotos.length())
    assertEquals(market.getString("photo"),publicPhotos.getJSONObject(0).getString("id"))
    assertTrue(runCatching{api.marketPublicPhoto(listing,market.getString("unpublished"))}.isFailure)
    val previewTag="living-market-preview-"+listing
    rule.waitUntil(20000){rule.onAllNodesWithTag(previewTag).fetchSemanticsNodes().size==1}
    rule.onNodeWithTag(previewTag).performScrollTo().assertIsDisplayed()
    click("Voir l’annonce")
    val hero=rule.onNodeWithTag("living-market-hero-edge")
    val back=rule.onNodeWithTag("living-market-hero-back")
    rule.waitUntil(20000){rule.onAllNodesWithTag("living-market-cover").fetchSemanticsNodes().size==1}
    hero.assertIsDisplayed()
    back.assertIsDisplayed().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f))
    val frame=hero.fetchSemanticsNode().boundsInWindow
    val action=back.fetchSemanticsNode().boundsInWindow
    assertTrue("Real listing photo must enter the status bar region while the back control starts below it",frame.top<=2f&&action.top>frame.top+8f&&action.bottom<frame.bottom)
    rule.onNodeWithTag("living-market-rent").assertIsDisplayed().assertTextContains("95000 FCFA",substring=true)
    rule.onNodeWithTag("living-market-hero-options").assertIsDisplayed().performClick()
    rule.onNodeWithText("Voir les informations").assertIsDisplayed()
    if(marketCanonicalLink(listing)!=null)rule.onNodeWithText("Partager sur WhatsApp").assertIsDisplayed()
    else rule.onNodeWithText("Partager sur WhatsApp").assertDoesNotExist()
    android.os.ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("input keyevent 4")).use{it.readBytes()}
    rule.onNodeWithText("Voir les informations").assertDoesNotExist()
    back.performClick()
    hero.assertDoesNotExist()
   }else{
   rule.waitUntil(20000){rule.onAllNodesWithText("Rechercher / actualiser").fetchSemanticsNodes().isNotEmpty()&&rule.onAllNodesWithText("Aucun résultat").fetchSemanticsNodes().isNotEmpty()}
   }
   rule.onNodeWithText("Service indisponible ou accès refusé. Aucune opération n’est confirmée.").assertDoesNotExist()
  }
 }
 @Test fun architectureManagerAssociateRealJourneys(){
  val f=fixture();val a=f.getJSONObject("architecture");val api=api(f)
  fun login(k:String):NativeSession{val v=a.getJSONObject(k);return api.login(v.getString("login"),v.getString("password"),false)}
  fun event(vararg fields:Pair<String,Any>):JSONObject=JSONObject().apply{put("event_id",java.util.UUID.randomUUID().toString());fields.forEach{put(it.first,it.second)}}
  val owner=login("owner");val manager=login("manager");val associate=login("associate")
  val site=a.getString("site");val mid=a.getJSONObject("manager").getString("id");val aid=a.getJSONObject("associate").getString("id")
  assertEquals("associate",associate.role);assertTrue(api.property(owner,"architecture_status").getBoolean("multi_associate"))
  val unit=event("site_id" to site,"label" to "ARC native unit")
  assertTrue(runCatching{api.property(manager,"create_unit",unit)}.isFailure)
  api.property(owner,"manager_grant",event("account_id" to mid,"site_id" to site,"capability" to "property","read" to true,"write" to true))
  api.property(manager,"create_unit",unit)
  assertTrue(runCatching{api.property(manager,"create_unit",event("site_id" to a.getString("other"),"label" to "Forbidden"))}.isFailure)
  val month=java.time.YearMonth.now(java.time.ZoneId.of("Africa/Douala")).toString()+"-01"
  api.property(owner,"associate_share",event("account_id" to aid,"scope_kind" to "unit","scope_id" to unit.getString("event_id"),"month" to month,"bps" to 2500,"basis" to "net_collected_rent","convention" to "Native fixture agreement","confirmed" to true))
  assertEquals(2500,api.property(associate,"associate_view",JSONObject().put("month",month)).getJSONArray("units").getJSONObject(0).getInt("bps"))
  assertTrue(runCatching{api.property(associate,"rename_unit",event("unit_id" to unit.getString("event_id"),"label" to "Forbidden"))}.isFailure)
  lateinit var current:MutableState<NativeSession>
  rule.setContent{MaterialTheme{current=remember{mutableStateOf(manager)};Column(Modifier.verticalScroll(rememberScrollState())){key(current.value.member){CollaboratorWorkspace(api,current.value,"fr")}}}}
  visible("Espace responsable");visible("ARC site — ARC native unit");visible("Gestion déléguée")
  rule.onNodeWithTag("collaborator-nav-work").assertIsSelected().assertIsDisplayed()
  rule.onNodeWithTag("collaborator-nav-receipts").assertIsDisplayed().performClick()
  rule.onNodeWithTag("collaborator-panel-receipts").assertIsDisplayed()
  rule.onNodeWithText("Gestion déléguée").assertIsNotDisplayed()
  rule.onNodeWithTag("collaborator-nav-work").performClick()
  rule.onNodeWithText("Gestion déléguée").assertExists()
  rule.runOnIdle{current.value=associate};visible("Espace associé — lecture seule");visible("ARC native unit — 25.0%")
  rule.onNodeWithTag("collaborator-nav-receipts").assertDoesNotExist()
  rule.onNodeWithTag("collaborator-nav-work").assertIsSelected()
  rule.onNodeWithText("Gestion déléguée").assertDoesNotExist();rule.onNodeWithText("Enregistrer").assertDoesNotExist()
  api.property(owner,"associate_scope_revoke",event("account_id" to aid,"unit_id" to unit.getString("event_id")))
  assertEquals(0,api.property(associate,"associate_view",JSONObject().put("month",month)).getJSONArray("units").length())
  click("Actualiser");rule.waitUntil(20000){rule.onAllNodesWithText("ARC native unit — 25.0%").fetchSemanticsNodes().isEmpty()}
 }

 @Test fun centralOperatorRealTotpProvisionAndRecovery(){
  val f=fixture();val api=api(f);val op=f.getJSONObject("operator");val landlord=f.getJSONObject("recovery")
  val initial=api.login(op.getString("login"),op.getString("password"),true)
  rule.setContent{MaterialTheme{var s by remember{mutableStateOf(initial)};Column(Modifier.verticalScroll(rememberScrollState())){SupportAccounts(api,s,"fr"){s=it}}}}
  rule.onNodeWithText("Créer le compte bailleur").assertDoesNotExist()
  click("Configurer ou vérifier");val seed=text("central-totp-seed");fill("central-totp-code",totp(seed));click("Vérifier")
  visible("Créer le compte bailleur");fill("central-org","Android fixture organization");fill("central-name","Android fixture owner");fill("central-note","Identity checked by fixture only");click("Créer le compte bailleur")
  rule.waitUntil(20000){rule.onAllNodesWithTag("central-login").fetchSemanticsNodes().isNotEmpty()||rule.onAllNodesWithText("Impossible de traiter la demande.").fetchSemanticsNodes().isNotEmpty()};rule.onNodeWithText("Impossible de traiter la demande.").assertDoesNotExist();val id=text("central-login");val pw=text("central-password");val newOwner=api.login(id,pw,false);assertTrue(newOwner.role=="owner"&&newOwner.mustChange&&newOwner.org!=initial.org)
  click("Masquer définitivement")
  fill("central-referral-review-id",id);click("Consulter le bailleur")
  assertTrue(text("central-referral-review-result").contains("none"))
  try{api.referralReview(newOwner,id);fail("Owner must not inspect referral review")}catch(_:IllegalArgumentException){}
  api.recovery(landlord.getString("login"),"Native recovery fixture")
  click("Afficher les demandes");click("Native recovery fixture — "+landlord.getString("login"));fill("central-recovery-note","Native identity checked fixture");click("Réinitialiser le compte")
  val resetId=text("central-login");val resetPw=text("central-password");assertTrue(resetId==landlord.getString("login"));assertTrue(api.login(resetId,resetPw,false).mustChange)
  click("Masquer définitivement")
 }
 @Test fun billingRealOwnerInteractions(){
  val f=fixture();val offline=java.util.concurrent.atomic.AtomicBoolean(false);val api=api(f){offline.get()};val landlord=f.getJSONObject("billing");val s=try{api.login(landlord.getString("login"),landlord.getString("password"),true)}catch(e:AuthFailure){throw AssertionError("Billing fixture login HTTP "+e.status,e)}
  rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){BillingPanel(api,s,"fr")}}}
  visible("Mon abonnement");visible("Choisissez votre formule")
  rule.onNodeWithTag("billing-offers").assertIsDisplayed()
  captureLivingPng("subscription-offers.png")
  visible("Chambres en gestion : 1");click("Consulter mon abonnement");visible("Chambres en gestion : 1")
  visible("Durée");visible("Moyen de paiement");visible("Orange Money");visible("MTN MoMo");visible("Montant à payer")
  rule.onNodeWithText("Montant à payer").performScrollTo()
  captureLivingPng("subscription-payment.png")
  click("Préparer le renouvellement");visible("Aucun paiement n’a été confirmé.")
  rule.onNodeWithText("Déclarer le paiement").assertIsNotEnabled()
  fill("billing-reference","NATIVEBILL"+java.util.UUID.randomUUID().toString().replace("-","").take(12))
  fill("billing-payer","699000002")
  val time=java.time.LocalDateTime.now(java.time.ZoneId.of("Africa/Douala")).format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"))
  fill("billing-time",time);click("Déclarer le paiement");visible("Aucun paiement n’a été confirmé.")
  click("Mon code de parrainage");rule.waitUntil(15000){rule.onAllNodesWithContentDescription("QR de parrainage").fetchSemanticsNodes().isNotEmpty()}
  offline.set(true);click("Marquer comme lu");visible("Enregistré sur cet appareil — transmission en attente (1)")
  rule.onNodeWithText("Lu").assertDoesNotExist()
  offline.set(false)
  rule.waitUntil(45000){rule.onAllNodesWithText("Lu").fetchSemanticsNodes().isNotEmpty()}
  rule.onNodeWithText("Réessayer la transmission").assertDoesNotExist()
  val db=ReminderReadStore.open(rule.activity.applicationContext)
  val remaining=kotlinx.coroutines.runBlocking{db.events().pending(s.org,s.member,s.device)}
  assertTrue("Receipt must clear only acknowledged event",remaining.isEmpty())
 }
 @Test fun maintenanceNativeLifecycle(){
  val f=fixture();val p=f.getJSONObject("services");val api=api(f)
  fun login(role:String):NativeSession{val a=p.getJSONObject(role);return api.login(a.getString("login"),a.getString("password"),true)}
  val tenant=login("tenant");val owner=login("owner");val staff=login("staff");val lease=p.getString("lease")
  val current=mutableStateOf(tenant)
  rule.setContent{MaterialTheme{key(current.value.member){Column(Modifier.verticalScroll(rememberScrollState())){if(current.value.role=="tenant")TenantDossiers(api,current.value,"fr",showSummary=false) else B5Pages(api,current.value,"fr",pageIds=setOf("maintenance"))}}}}
  fun tap(tag:String){readyTag(tag);rule.onNodeWithTag(tag).performScrollTo().performClick()}
  tap("n5-lease-"+lease);fill("n5-title","Fuite fixture CI");fill("n5-description","Fuite sous le lavabo du logement de qualification.");tap("n5-send");visible("Reçu")
  fun reports()=api.property(tenant,"n5_maintenance_list",JSONObject().put("lease_id",lease)).getJSONArray("rows")
  val initial=reports();assertEquals(1,initial.length());val id=initial.getJSONObject(0).getString("id");rule.onNodeWithTag("n5-report-"+id).assertExists()
  fun switch(actor:NativeSession){rule.runOnIdle{current.value=actor};tap("living-service-maintenance");click("Rechercher / actualiser");readyTag("maintenance-select-"+id)}
  fun transition(op:String,state:String,extra:Pair<String,String>?=null){
   tap("maintenance-select-"+id);tap("maintenance-action-"+op)
   if(op=="n5_maintenance_triage")click("Normale")
   extra?.let{fill("b5-field-"+it.first,it.second)}
   fill("b5-field-note","Motif de qualification autorisé")
   tap("maintenance-confirm");tap("maintenance-submit")
   visible("Action confirmée par le serveur: "+state)
   readyTag("maintenance-select-"+id)
   assertEquals(state,reports().getJSONObject(0).getString("state"))
  }
  switch(owner);transition("n5_maintenance_triage","qualified");transition("n5_maintenance_assign","assigned","assignee_id" to staff.member)
  switch(staff);rule.onNodeWithTag("maintenance-select-"+id).performScrollTo().performClick();rule.onNodeWithTag("maintenance-action-n5_maintenance_close").assertDoesNotExist()
  transition("n5_maintenance_start","in_progress");transition("n5_maintenance_complete","work_completed")
  switch(owner);transition("n5_maintenance_rework","rework_requested")
  switch(staff);transition("n5_maintenance_start","in_progress");transition("n5_maintenance_complete","work_completed")
  switch(owner);transition("n5_maintenance_close","closed")
  rule.runOnIdle{current.value=tenant};tap("n5-lease-"+lease);tap("n5-reports-refresh")
  rule.waitUntil(20000){rule.onAllNodes(hasText("Clôturé") and hasAnyAncestor(hasTestTag("n5-report-"+id)),useUnmergedTree=true).fetchSemanticsNodes().isNotEmpty()}
  assertEquals("closed",reports().getJSONObject(0).getString("state"))
 }
 @Test fun supportNativeLifecycle(){
  val f=fixture();val p=f.getJSONObject("services");val api=api(f)
  fun login(role:String):NativeSession{val a=p.getJSONObject(role);return api.login(a.getString("login"),a.getString("password"),true)}
  val owner=login("owner");val initial=login("agent");val setup=api.operatorSetup(initial)
  val agent=api.operatorVerify(initial,setup.getJSONArray("factors").getJSONObject(0).getString("id"),totp(setup.getString("secret")))
  val current=mutableStateOf(owner)
  rule.setContent{MaterialTheme{key(current.value.member){Column(Modifier.verticalScroll(rememberScrollState())){LoyableTransverse(api,current.value,"fr",directTab="support",showLocaleSetting=false)}}}}
  readyTag("living-support-subject");fill("living-support-subject","Assistance fixture CI");fill("support-create-message","Question de qualification locale")
  readyTag("support-create");rule.onNodeWithTag("support-create").performScrollTo().performClick();visible("Assistance fixture CI · open")
  val rows=api.transverse(owner,"n6_support_list").getJSONArray("rows")
  val ticket=(0 until rows.length()).map{rows.getJSONObject(it)}.single{it.getString("subject")=="Assistance fixture CI"}.getString("id")
  rule.runOnIdle{current.value=agent}
  readyTag("support-claim-"+ticket);rule.onNodeWithTag("support-claim-"+ticket).performScrollTo().performClick();visible("Assistance fixture CI · assigned")
  readyTag("support-reply-message");fill("support-reply-message","Réponse de qualification")
  readyTag("support-reply");rule.onNodeWithTag("support-reply").performScrollTo().performClick();visible("Assistance fixture CI · waiting_customer")
  readyTag("support-resolve");rule.onNodeWithTag("support-resolve").performScrollTo().performClick();visible("Assistance fixture CI · resolved")
  rule.runOnIdle{current.value=owner}
  readyTag("support-ticket-"+ticket);rule.onNodeWithTag("support-ticket-"+ticket).performScrollTo().performClick();visible("Réponse de qualification")
  readyTag("support-close");rule.onNodeWithTag("support-close").performScrollTo().performClick();visible("Assistance fixture CI · closed")
  rule.onNodeWithTag("support-reply").assertDoesNotExist()
  val result=api.transverse(owner,"n6_support_list").getJSONArray("rows")
  assertEquals("closed",(0 until result.length()).map{result.getJSONObject(it)}.single{it.getString("id")==ticket}.getString("state"))
 }
 @Test fun propertyMutationRecovery(){
  val f=fixture();val p=f.getJSONObject("propertyRecovery");val api=api(f);val s=api.login(p.getString("login"),p.getString("password"),true)
  rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){PropertyWorkspace(api,s,"fr")}}}
  readyTag("owner-property-create-toggle")
  rule.onNodeWithTag("owner-property-empty").assertExists()
  rule.onNodeWithTag("owner-property-create-toggle").performScrollTo().performClick()
  rule.onNodeWithTag("owner-property-site").performScrollTo().performClick()
  rule.onNodeWithTag("property-choice-"+p.getString("site")).performClick()
  fill("property-field-7","Studio reprise CI")
  click("Ajouter le logement")
  rule.waitUntil(20000){rule.onAllNodesWithTag("property-pending-unknown").fetchSemanticsNodes().size==1}
  readyTag("property-recover")
  fun onlyUnit():String{
   val rows=api.property(s,"list").getJSONArray("units")
   assertEquals("Exactly one persisted unit despite lost response",1,rows.length())
   val unit=rows.getJSONObject(0)
   assertEquals("Studio reprise CI",unit.getString("label"));assertEquals(p.getString("site"),unit.getString("site_id"))
   return unit.getString("id")
  }
  val id=onlyUnit()
  rule.onNodeWithTag("property-recover").performScrollTo().performClick()
  rule.waitUntil(20000){rule.onAllNodesWithTag("property-pending-confirmed").fetchSemanticsNodes().size==1}
  readyTag("property-recover")
  assertEquals(id,onlyUnit())
  rule.onNodeWithTag("property-recover").performScrollTo().performClick()
  rule.waitUntil(20000){rule.onAllNodesWithTag("property-pending-confirmed").fetchSemanticsNodes().isEmpty()&&rule.onAllNodesWithTag("owner-property-unit-"+id).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag("owner-property-unit-"+id).performScrollTo().assertIsDisplayed()
  rule.onNode(hasText("Studio reprise CI") and hasAnyAncestor(hasTestTag("owner-property-unit-"+id)),useUnmergedTree=true).assertExists()
  assertEquals(id,onlyUnit())
  rule.onNodeWithTag("property-recover").assertDoesNotExist()
 }
 @Test fun propertyRealOwnerJourney(){
  val f=fixture();val api=api(f);val p=f.getJSONObject("property");val s=api.login(p.getString("login"),p.getString("password"),true)
  val declarationTenant=mutableStateOf<NativeSession?>(null)
  val receiptPreview=mutableStateOf<JSONObject?>(null)
  val tenantOverview=mutableStateOf(false)
  rule.setContent{
   MaterialTheme{
    val renter=declarationTenant.value
    val preview=receiptPreview.value
    key(renter!=null,preview?.optString("lookup_id"),tenantOverview.value){
     Column(Modifier.verticalScroll(rememberScrollState())){
      if(renter==null){PropertyWorkspace(api,s,"fr");PropertyAdvanced(api,s,"fr")}
      else if(tenantOverview.value)LoyableTenantHomeSummary(api,renter,"fr",remember{TenantDossierReadState()},true,java.time.LocalDate.parse("2027-01-12"))
      else if(preview!=null)ReceiptStoryCard(api,renter,"fr",preview)
      else PropertyAdvanced(api,renter,"fr",setOf(1),autoLoad=true)
     }
    }
   }
  }
  fun select(id:String){try{rule.waitUntil(20000){rule.onAllNodesWithTag("property-choice-"+id).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("Missing property selection: "+id,e)};rule.onNodeWithTag("property-choice-"+id).performScrollTo().performClick()}
  fun chooseFrom(tag:String,id:String){
   rule.onNodeWithTag(tag).performScrollTo().performClick()
   rule.onNodeWithTag("property-choice-"+id).assertIsDisplayed().performClick()
  }
  fun selectCollection(id:String)=chooseFrom("owner-collection-due",id)
  fun matching(key:String,match:(JSONObject)->Boolean):JSONObject{
   val a=api.property(s,"list").getJSONArray(key)
   val rows=(0 until a.length()).map{a.getJSONObject(it)}.filter(match)
   assertEquals("Exactly one matching persisted "+key,1,rows.size);return rows.single()
  }
  fun saved(){rule.waitUntil(20000){rule.onAllNodes(hasTestTag("property-operation-status") and hasText("Enregistré")).fetchSemanticsNodes().size==1};readyTag("property-list-refresh")}
  click("Actualiser le patrimoine");readyTag("owner-property-create-toggle")
  rule.onNodeWithTag("owner-property-empty").assertExists()
  rule.onNodeWithTag("owner-property-create-toggle").performScrollTo().performClick()
  chooseFrom("owner-property-site",p.getString("site"))
  fill("property-field-7","Studio Android");click("Ajouter le logement")
  saved()
  val unit=matching("units"){it.optString("label")=="Studio Android"&&it.optString("site_id")==p.getString("site")}.getString("id")
  val unitTag="owner-property-unit-"+unit
  rule.waitUntil(20000){rule.onAllNodesWithTag(unitTag).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag(unitTag).performScrollTo().assertIsDisplayed()
  rule.onNode(hasText("Studio Android") and hasAnyAncestor(hasTestTag(unitTag)),useUnmergedTree=true).assertExists()
  click("Baux");rule.onNodeWithTag("owner-lease-submit").assertIsNotEnabled();chooseFrom("owner-lease-unit",unit);chooseFrom("owner-lease-tenant",p.getString("membership"));fill("property-field-11","2026-12-01");fill("property-field-12","2027-11-30");fill("property-field-13","50000");click("Créer le bail");saved()
  val lease=matching("leases"){it.optString("unit_id")==unit&&it.optString("membership_id")==p.getString("membership")&&it.optString("starts_on")=="2026-12-01"}.getString("id");click("Loyers");chooseFrom("owner-due-lease",lease);fill("property-field-16","2026-12-05");click("Créer l’échéance");saved()
  val due=matching("dues"){it.optString("lease_id")==lease&&it.optString("due_on")=="2026-12-05"}.getString("id");click("Encaissements");selectCollection(due);fill("property-field-19","20000");fill("property-field-20","ANDROID-RENT-01")
  rule.onNodeWithText("Confirmer l’encaissement").assertIsNotEnabled()
  rule.onNodeWithTag("property-confirm").performScrollTo().performClick()
  rule.onNodeWithTag("owner-collection-submit").assertIsEnabled()
  fill("property-field-20","ANDROID-RENT-01-EDIT")
  rule.onNodeWithTag("owner-collection-submit").assertIsNotEnabled()
  fill("property-field-20","ANDROID-RENT-01")
  rule.runOnIdle{
   val window=rule.activity.window
   androidx.core.view.WindowCompat.getInsetsController(window,window.decorView).hide(androidx.core.view.WindowInsetsCompat.Type.ime())
  }
  rule.onNodeWithTag("owner-collection-form").performScrollTo()
  captureLivingPng("owner-collection-form.png")
  rule.onNodeWithTag("property-confirm").performScrollTo().performClick()
  click("Confirmer l’encaissement");visible("ANDROID-RENT-01 — 20000 FCFA")
  click("Loyers");visible("2026-12-05 — Solde : 30000 FCFA")
  assertEquals(30000L,matching("dues"){it.optString("id")==due}.getLong("balance"))
  val lookup=matching("payments"){it.optString("due_id")==due&&it.optString("reference")=="ANDROID-RENT-01"}.getString("lookup_id")
  val archived=api.receipt(s,lookup);assertEquals(20000L,archived.getLong("paid"));assertEquals(30000L,archived.getLong("remaining"))
  click("Encaissements");click("Retrouver le reçu");visible("Télécharger le reçu (PNG)");visible("Télécharger le reçu (PDF)");visible("Partager le reçu (PNG)");visible("Partager le reçu (PDF)")
  val bitmap=ReceiptRender.compose(rule.activity,archived)
  val pixels=IntArray(255*255);bitmap.getPixels(pixels,0,255,705,1120,255,255)
  assertEquals(ReceiptRender.link(archived),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(255,255,pixels)))).text)
  val png=java.io.ByteArrayOutputStream();LandlordSticker.png(bitmap,png);val decoded=android.graphics.BitmapFactory.decodeByteArray(png.toByteArray(),0,png.size());try{assertEquals(1055,decoded.width);assertEquals(1491,decoded.height);val exported=IntArray(255*255);decoded.getPixels(exported,0,255,705,1120,255,255);assertEquals("Exported PNG archive QR",ReceiptRender.link(archived),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(255,255,exported)))).text)}finally{decoded.recycle()}
// Exercise deterministic archive identifiers in the same existing property journey,
// in addition to the actual randomly allocated receipts, with unchanged detector.
for(i in 0L..7L){val candidate=JSONObject(archived.toString()).put("lookup_id",java.util.UUID(0x123456789abcdef0L,i).toString());val sample=ReceiptRender.compose(rule.activity,candidate);try{val pix=IntArray(255*255);sample.getPixels(pix,0,255,705,1120,255,255);assertEquals(ReceiptRender.link(candidate),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(255,255,pix)))).text)}finally{sample.recycle()}}
  val file=java.io.File.createTempFile("receipt-ci",".pdf",rule.activity.cacheDir);try{file.outputStream().use{LandlordSticker.pdf(bitmap,it)};android.graphics.pdf.PdfRenderer(android.os.ParcelFileDescriptor.open(file,android.os.ParcelFileDescriptor.MODE_READ_ONLY)).use{renderer->assertEquals(1,renderer.pageCount);renderer.openPage(0).use{page->assertEquals(595,page.width);assertEquals(842,page.height)}}}finally{file.delete();bitmap.recycle()}
  assertEquals(archived.toString(),api.receipt(s,lookup).toString())
  click("Loyers");chooseFrom("owner-due-lease",lease);fill("property-field-16","2026-12-01");rule.onNodeWithTag("property-schedule-through").assertDoesNotExist();rule.onNodeWithTag("owner-due-schedule-toggle").performScrollTo().performClick();fill("property-schedule-through","2027-03-31");fill("property-schedule-day","31");click("Générer l’échéancier");visible("2027-02-28 — Solde : 50000 FCFA")
  click("Encaissements");assertEquals(0,api.property(s,"list").getJSONArray("quittances").length());selectCollection(due);fill("property-field-19","30000");fill("property-field-20","ANDROID-RENT-02");rule.onNodeWithTag("property-confirm").performScrollTo().performClick();click("Confirmer l’encaissement");visible("Quittance de loyer — 2026-12 — Studio Android")
  val q=api.property(s,"list").getJSONArray("quittances").getJSONObject(0);val discharge=api.receipt(s,q.getString("lookup_id"));assertEquals("quittance",discharge.getString("document_kind"));assertEquals(50000L,discharge.getLong("paid"));assertEquals(0L,discharge.getLong("remaining"))
  click("Devis et dépenses")
  fun financeSelect(id:String){try{rule.waitUntil(20000){rule.onAllNodesWithTag("finance-choice-"+id).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("Missing finance selection: "+id,e)};rule.onNodeWithTag("finance-choice-"+id).performScrollTo().performClick()}
  financeSelect(unit);financeSelect("quote");fill("finance-field-7","Plomberie");fill("finance-field-8","2026-11-01");fill("finance-field-9","25000");fill("finance-field-10","ANDROID-QUOTE-01");click("Enregistrer");visible("ANDROID-QUOTE-01 — Devis — Plomberie — 25000 FCFA")
  val quoteId=api.property(s,"list").getJSONArray("charges").getJSONObject(0).getString("id");financeSelect("expense");financeSelect(quoteId);fill("finance-field-9","20000");fill("finance-field-10","ANDROID-EXPENSE-01");click("Enregistrer");visible("ANDROID-EXPENSE-01 — Dépense — Plomberie — 20000 FCFA")
  click("Cautions");financeSelect(lease);financeSelect("received");fill("finance-field-8","2026-11-01");fill("finance-field-9","100000");fill("finance-field-10","ANDROID-DEP-01");fill("finance-field-12","Caution reçue avec justificatif");click("Enregistrer");visible("Cautions détenues (total) : 100000 FCFA");visible("Solde de caution du bail : 100000 FCFA");val depRows=api.property(s,"list").getJSONArray("deposits");val dep=api.receipt(s,depRows.getJSONObject(0).getString("lookup_id"));assertEquals("deposit",dep.getString("document_kind"));assertEquals(100000L,dep.getLong("deposit_after"));assertTrue(ReceiptRender.filename(dep,"pdf").startsWith("LOYABLE_Caution_"));val hist=api.receiptHistory(s,0);assertEquals(4,hist.length());assertTrue((0 until hist.length()).any{hist.getJSONObject(it).getString("lookup_id")==dep.getString("lookup_id")});val depBitmap=ReceiptRender.compose(rule.activity,dep);try{val pix=IntArray(255*255);depBitmap.getPixels(pix,0,255,705,1120,255,255);assertEquals(ReceiptRender.link(dep),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(255,255,pix)))).text)}finally{depBitmap.recycle()}
  financeSelect("returned");fill("finance-field-9","40000");fill("finance-field-10","ANDROID-DEP-02");fill("finance-field-12","Restitution partielle justifiée");click("Enregistrer");visible("Cautions détenues (total) : 60000 FCFA");visible("Solde de caution du bail : 60000 FCFA")
  click("Synthèse et calendrier");fill("finance-field-19","2026-11");visible("Dépenses réelles : 20000 FCFA");visible("Cautions détenues (total) : 60000 FCFA");visible("Logements sous bail pendant le mois : 0");fill("finance-field-19","2026-12");visible("Logements sous bail pendant le mois : 1");visible("Solde actuel des loyers du mois : 0 FCFA");financeSelect(p.getString("emptySite"));visible("Logements au patrimoine actuel : 0");visible("Cautions détenues (site) : 0 FCFA");financeSelect(p.getString("site"));visible("Cautions détenues (site) : 60000 FCFA");fill("finance-field-19","2027-11");visible("2027-11-30 — Studio Android");financeSelect("all-report-sites");visible("Cautions détenues (total) : 60000 FCFA");click("Patrimoine");rule.onNodeWithTag("owner-property-rename-toggle").performScrollTo().performClick();chooseFrom("owner-property-rename-choice",unit);fill("property-rename-label","Studio Android rénové");click("Renommer le logement");rule.waitUntil(20_000){rule.onAllNodes(hasText("Studio Android rénové") and hasAnyAncestor(hasTestTag("owner-property-unit-"+unit)),useUnmergedTree=true).fetchSemanticsNodes().isNotEmpty()};assertEquals("Studio Android rénové",api.property(s,"list").getJSONArray("units").getJSONObject(0).getString("label"));assertEquals("Studio Android",api.receipt(s,discharge.getString("lookup_id")).getString("unit"))
  click("Fiches locataires");fill("tenant-record-search","no-tenant-fixture-000");visible("Aucun locataire trouvé");fill("tenant-record-search","");select(p.getString("membership"));visible("Historique des baux");visible("Studio Android rénové — 2026-12-01 / 2027-11-30 — 50000 FCFA");fill("tenant-record-phone","abc");rule.onNodeWithText("Enregistrer les coordonnées").assertIsNotEnabled();fill("tenant-record-phone","699000001");fill("tenant-record-contact-name","Contact fixture");rule.onNodeWithText("Enregistrer les coordonnées").assertIsNotEnabled();fill("tenant-record-contact-phone","699000002");visible("Monsieur");visible("Madame");visible("Mademoiselle");rule.onNodeWithTag("tenant-civilite-mlle").performScrollTo().performClick();click("Enregistrer les coordonnées");visible("699000001 Contact fixture 699000002");assertEquals("mlle",api.property(s,"list").getJSONArray("tenant_directory").getJSONObject(0).getString("civilite"));assertEquals("699000001",api.property(s,"list").getJSONArray("tenant_directory").getJSONObject(0).getString("phone"))
  val historic=java.util.UUID.randomUUID().toString();api.property(s,"import_arrears",JSONObject().put("event_id",historic).put("lease_id",lease).put("due_on","2026-09-05").put("amount",80000).put("evidence_note","Native synthetic migration fixture"))
  val adv=api.property(s,"bulk_list");val arr=adv.getJSONArray("dues");val ar=(0 until arr.length()).map{arr.getJSONObject(it)}.first{it.getString("due_on")=="2026-09-05"}.getString("id");val jn=(0 until arr.length()).map{arr.getJSONObject(it)}.first{it.getString("due_on")=="2027-01-31"}.getString("id")
  fun event(vararg pairs:Pair<String,Any>)=JSONObject().put("event_id",java.util.UUID.randomUUID().toString()).apply{pairs.forEach{put(it.first,it.second)}}
  val ct=java.util.UUID.randomUUID().toString();val bytes="%PDF-1.4\\n% native contract fixture\\n%%EOF".toByteArray();api.property(s,"contract_put",JSONObject().put("lease_id",lease).put("contract_id",ct).put("mime","application/pdf").put("content",android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP)))
  assertArrayEquals(bytes,android.util.Base64.decode(api.property(s,"contract_get",JSONObject().put("contract_id",ct)).getString("content"),android.util.Base64.DEFAULT))
  val ts=api.login(p.getString("tenantLogin"),p.getString("tenantPassword"),true)
  assertArrayEquals(bytes,android.util.Base64.decode(api.property(ts,"contract_get",JSONObject().put("contract_id",ct)).getString("content"),android.util.Base64.DEFAULT))
  api.property(s,"contract_revoke",event("contract_id" to ct));try{api.property(ts,"contract_get",JSONObject().put("contract_id",ct));fail("Revoked contract readable")}catch(_:Exception){}
  val dec=api.property(ts,"declare_rent",event("due_id" to ar,"amount" to 10000,"channel" to "cash","reference" to "NATIVE-DECL-01")).getString("id");val proofId=java.util.UUID.randomUUID().toString();api.property(ts,"proof_put",JSONObject().put("declaration_id",dec).put("proof_id",proofId).put("mime","application/pdf").put("content",android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP)));assertArrayEquals(bytes,android.util.Base64.decode(api.property(s,"proof_get",JSONObject().put("declaration_id",dec).put("proof_id",proofId)).getString("content"),android.util.Base64.DEFAULT))
  refreshAdvanced();advancedTab(1);visible("NATIVE-DECL-01");visible("En attente");rule.onNodeWithTag("rent-declaration-review").assertExists();rule.onNodeWithText("Confirmer la déclaration").assertIsNotEnabled();fill("advanced-note","Native fixture actual receipt");rule.onNodeWithText("Confirmer la déclaration").assertIsNotEnabled();rule.onNodeWithTag("advanced-confirm").performScrollTo().performClick();click("Confirmer la déclaration");visible("Confirmée");rule.onNodeWithTag("rent-declaration-status-"+dec).assertExists()
  advancedTab(3);rule.onNodeWithTag("advanced-choice-Échéance-"+ar).performScrollTo().performClick();click("Préparer la relance");click("Approuver la relance");visible("Niveau de relance 1 — 70000 FCFA — approved");click("Publier dans l’espace locataire");visible("Publiée");val tr=api.property(ts,"bulk_list").getJSONArray("reminders").getJSONObject(0).getString("id");api.property(ts,"read_rent_reminder",event("reminder_id" to tr));refreshAdvanced();visible("Publiée — Lue")
  advancedTab(2);rule.onNodeWithTag("advanced-choice-Bail-"+lease).performScrollTo().performClick();fill("advanced-ref","NATIVE-BATCH-01");rule.onNodeWithTag("advanced-choice-Échéance 1-"+ar).performScrollTo().performClick();fill("advanced-allocation-0","5000");rule.onNodeWithTag("advanced-choice-Échéance 2-"+jn).performScrollTo().performClick();fill("advanced-allocation-1","5000");rule.onNodeWithTag("advanced-confirm").performScrollTo().performClick();click("Confirmer la ventilation");visible("NATIVE-BATCH-01 — 10000 FCFA")
  advancedTab(6);rule.onNodeWithTag("advanced-choice-advance-lease-"+lease).performScrollTo().performClick();fill("advance-amount","15000");fill("advance-ref","NATIVE-ADVANCE-01");rule.onNodeWithTag("advance-confirm").performScrollTo().performClick();click("Enregistrer l’avance");visible("Solde d’avance : 15000 FCFA");val aid=api.property(s,"bulk_list").getJSONArray("advances").getJSONObject(0).getString("id");rule.onNodeWithTag("advanced-choice-advance-"+aid).performScrollTo().performClick();rule.onNodeWithTag("advanced-choice-advance-due-"+ar).performScrollTo().performClick();fill("advance-allocate-amount","5000");click("Affecter l’avance");visible("Solde d’avance : 10000 FCFA");assertEquals(10000L,api.property(ts,"bulk_list").getJSONArray("advances").getJSONObject(0).getLong("balance"))
  readyTag("advance-refund-amount");fill("advance-refund-amount","10001");fill("advance-refund-ref","NATIVE-ADVANCE-REFUND");fill("advance-refund-note","Actual manual refund fixture");rule.onNodeWithTag("advance-refund-confirm").performScrollTo().performClick();rule.onNodeWithTag("advance-refund-submit").assertIsNotEnabled();fill("advance-refund-amount","3000");rule.onNodeWithTag("advance-refund-submit").assertIsEnabled().performScrollTo().performClick();visible("Solde d’avance : 7000 FCFA");assertEquals(7000L,api.property(ts,"bulk_list").getJSONArray("advances").getJSONObject(0).getLong("balance"))
  val prior=java.util.UUID.randomUUID().toString();api.property(s,"create_lease",JSONObject().put("event_id",prior).put("unit_id",unit).put("membership_id",p.getString("membership")).put("starts_on","2026-11-01").put("ends_on","2026-11-30").put("monthly_rent",50000))
  val exp=api.property(s,"bulk_list").getJSONArray("expenses").getJSONObject(0).getString("id");refreshAdvanced();advancedTab(4);
  readyTag("advanced-choice-expense-"+exp);rule.onNodeWithTag("advanced-choice-expense-"+exp).assertIsEnabled().performScrollTo().performClick();
  readyTag("advanced-choice-Bail-"+prior);rule.onNodeWithTag("advanced-choice-Bail-"+prior).assertIsEnabled().performScrollTo().performClick();fill("advanced-amount","10000");fill("advanced-note","Native fixture rebilling authorized");rule.onNodeWithTag("advanced-confirm").performScrollTo().performClick();click("Enregistrer la refacturation");visible("10000 FCFA — Native fixture rebilling authorized");val rid=api.property(s,"bulk_list").getJSONArray("rebills").getJSONObject(0).getString("id");
  val expenseKey=api.property(s,"bulk_list").getJSONArray("expenses").getJSONObject(0).getString("id");val expenseProofKey=java.util.UUID.randomUUID().toString();api.property(s,"expense_proof_put",JSONObject().put("expense_id",expenseKey).put("proof_id",expenseProofKey).put("mime","application/pdf").put("content",android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP)));assertArrayEquals(bytes,android.util.Base64.decode(api.property(s,"expense_proof_get",JSONObject().put("expense_id",expenseKey).put("proof_id",expenseProofKey)).getString("content"),android.util.Base64.DEFAULT));refreshAdvanced();visible("Télécharger la pièce de dépense");assertEquals(0,api.property(ts,"bulk_list").getJSONArray("expense_proofs").length());
  readyTag("advanced-choice-rebill-"+rid);rule.onNodeWithTag("advanced-choice-rebill-"+rid).performScrollTo().performClick();fill("advanced-settle-amount","4000");fill("advanced-settle-ref","NATIVE-REBILL-PAY");rule.onNodeWithTag("advanced-settle-confirm").performScrollTo().performClick();rule.onNodeWithTag("advanced-settle-submit").assertIsEnabled().performScrollTo().performClick();visible("Solde de charge : 6000 FCFA");assertEquals(6000L,api.property(ts,"bulk_list").getJSONArray("rebills").getJSONObject(0).getLong("balance"))
  readyTag("advanced-choice-rebill-"+rid);rule.onNodeWithTag("advanced-choice-rebill-"+rid).performScrollTo().performClick();fill("advanced-settle-amount","6001");fill("advanced-settle-ref","NATIVE-REBILL-FINAL");rule.onNodeWithTag("advanced-settle-confirm").performScrollTo().performClick();rule.onNodeWithTag("advanced-settle-submit").assertIsNotEnabled();fill("advanced-settle-amount","6000");rule.onNodeWithTag("advanced-settle-submit").assertIsEnabled().performScrollTo().performClick();visible("Solde de charge : 0 FCFA");assertEquals(0L,api.property(ts,"bulk_list").getJSONArray("rebills").getJSONObject(0).getLong("balance"))
  val financeHistory=api.receiptHistory(s,0);val tenantHistory=api.receiptHistory(ts,0);val documents=(0 until financeHistory.length()).map{financeHistory.getJSONObject(it)}.filter{it.getString("kind") in setOf("advance","advance_refund","rebill")};assertEquals(4,documents.size)
  documents.forEach{doc->val key=doc.getString("lookup_id");assertTrue((0 until tenantHistory.length()).any{tenantHistory.getJSONObject(it).getString("lookup_id")==key});val archivedFinance=api.receipt(s,key);val tenantFinance=api.receipt(ts,key);assertEquals(archivedFinance.getString("number"),tenantFinance.getString("number"));assertTrue(ReceiptRender.filename(archivedFinance,"pdf").startsWith("LOYABLE_"+when(doc.getString("kind")){"advance"->"Avance";"advance_refund"->"Remboursement_Avance";else->"Charge"}+"_"));val bmp=ReceiptRender.compose(rule.activity,archivedFinance);try{val pix=IntArray(255*255);bmp.getPixels(pix,0,255,705,1120,255,255);assertEquals(ReceiptRender.link(archivedFinance),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(255,255,pix)))).text)}finally{bmp.recycle()}}
  val historical=java.util.UUID.randomUUID().toString();api.property(s,"create_lease",JSONObject().put("event_id",historical).put("unit_id",unit).put("membership_id",p.getString("membership")).put("starts_on","2026-06-01").put("ends_on","2026-06-30").put("monthly_rent",50000));refreshAdvanced();advancedTab(7);fill("calendar-date","2026-06-10");
  readyTag("advanced-choice-calendar-lease-"+historical);rule.onNodeWithTag("advanced-choice-calendar-lease-"+historical).performScrollTo().performClick();fill("calendar-notice","2026-06-10");fill("calendar-proposed-end","2026-06-30");fill("calendar-note","Native notice fixture");click("Consigner le préavis");readyTag("advanced-refresh");assertTrue((0 until api.property(s,"bulk_list").getJSONArray("lease_notices").length()).any{api.property(s,"bulk_list").getJSONArray("lease_notices").getJSONObject(it).getString("note")=="Native notice fixture"});rule.onNodeWithTag("lease-calendar-filters").assertExists();rule.waitUntil(20000){rule.onAllNodes(hasTestTag("lease-calendar-event") and hasAnyDescendant(hasText("Préavis",substring=false)) and hasAnyDescendant(hasText("2026-06-10",substring=false))).fetchSemanticsNodes().isNotEmpty()};click("Vue journalière");rule.onNodeWithTag("calendar-close-confirm").performScrollTo().performClick();click("Clôturer le bail");visible("Bail clôturé");fill("calendar-new-end","2026-07-31");rule.onNodeWithTag("calendar-renew-confirm").performScrollTo().performClick();click("Renouveler le bail");visible("Bail renouvelé");assertTrue(api.property(ts,"bulk_list").getJSONArray("lease_notices").length()>0)
  val requestId=java.util.UUID.randomUUID().toString();api.property(ts,"submit_lease_request",JSONObject().put("event_id",requestId).put("lease_id",lease).put("kind","renewal").put("proposed_on","2028-11-30").put("note","Native tenant renewal request"))
  refreshAdvanced();advancedTab(8);visible("Native tenant renewal request");rule.onNodeWithTag("lease-request-card-"+requestId).assertExists();rule.onNodeWithTag("request-approved-"+requestId).assertIsNotEnabled();rule.onNodeWithTag("request-rejected-"+requestId).assertIsNotEnabled();fill("request-answer","Native owner response fixture");readyTag("request-approved-"+requestId);rule.onNodeWithTag("request-approved-"+requestId).performScrollTo().performClick();visible("Native owner response fixture");val tenantRequests=api.property(ts,"bulk_list").getJSONArray("lease_requests");assertTrue((0 until tenantRequests.length()).any{tenantRequests.getJSONObject(it).getString("id")==requestId&&tenantRequests.getJSONObject(it).getString("state")=="approved"});val ownerLeases=api.property(s,"bulk_list").getJSONArray("leases");assertTrue((0 until ownerLeases.length()).any{ownerLeases.getJSONObject(it).getString("id")==lease&&ownerLeases.getJSONObject(it).isNull("renewed_to")})
  advancedTab(5);fill("advanced-month","2026-11");click("Charger le journal");visible("Exporter CSV");val journal=api.property(s,"accounting_journal",JSONObject().put("month","2026-11"));assertTrue(journal.getJSONArray("rows").length()>0)
  // N4 additional business coverage through real authenticated native client and Compose projections.
  val bld=java.util.UUID.randomUUID().toString()
  api.property(s,"create_building",JSONObject().put("event_id",bld).put("site_id",p.getString("site")).put("name","Immeuble natif fixture").put("address","Rue native"))
  api.property(s,"save_unit_profile",event("unit_id" to unit,"building_id" to bld,"address" to "Adresse native","property_type" to "Studio","room_count" to 2,"equipment" to "Eau","neighborhood" to "Bonamoussadi"))
  api.property(s,"save_unit_profile",event("unit_id" to unit,"building_id" to bld,"address" to "Adresse native révisée","property_type" to "Studio","room_count" to 2,"equipment" to "Eau","neighborhood" to "Bonamoussadi"))
  fun records(key:String)=api.property(s,"list").getJSONArray(key).let{array->(0 until array.length()).map{array.getJSONObject(it)}}
  assertEquals(2,records("unit_profile_history").count{it.getString("unit_id")==unit})
  assertTrue(records("unit_profiles").any{it.getString("unit_id")==unit&&it.getString("neighborhood")=="Bonamoussadi"&&it.getString("address")=="Adresse native révisée"})
  val picture=android.graphics.Bitmap.createBitmap(4,4,android.graphics.Bitmap.Config.ARGB_8888);val photoBytes=java.io.ByteArrayOutputStream();picture.compress(android.graphics.Bitmap.CompressFormat.PNG,100,photoBytes);picture.recycle()
  val photo=java.util.UUID.randomUUID().toString()
  api.property(s,"unit_photo_put",JSONObject().put("unit_id",unit).put("photo_id",photo).put("mime","image/png").put("content",android.util.Base64.encodeToString(photoBytes.toByteArray(),android.util.Base64.NO_WRAP)))
  assertArrayEquals(photoBytes.toByteArray(),android.util.Base64.decode(api.property(s,"unit_photo_get",JSONObject().put("unit_id",unit).put("photo_id",photo)).getString("content"),android.util.Base64.DEFAULT))
  assertTrue(runCatching{api.property(ts,"unit_photo_get",JSONObject().put("unit_id",unit).put("photo_id",photo))}.isFailure)
  // The profile editor separates identity, optional fields, history and private photos.
  click("Actualiser le patrimoine")
  click("Patrimoine")
  rule.onNodeWithTag("owner-property-buildings-toggle").performScrollTo().performClick()
  visible("Immeuble natif fixture")
  rule.onNodeWithTag("owner-property-buildings-toggle").performScrollTo().performClick()
  rule.onNodeWithTag("owner-property-profile-toggle").performScrollTo().performClick()
  rule.onNodeWithTag("owner-profile-address").assertDoesNotExist()
  chooseFrom("owner-profile-unit",unit)
  val address=rule.onNodeWithTag("owner-profile-address").performScrollTo().assertIsDisplayed()
  assertEquals("Adresse native révisée",address.fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
  rule.onNodeWithTag("owner-profile-building").assertDoesNotExist()
  rule.onNodeWithTag("owner-profile-history").assertDoesNotExist()
  rule.onNodeWithTag("owner-profile-photos").assertDoesNotExist()
  rule.onNodeWithTag("owner-profile-extra-toggle").performScrollTo().performClick()
  rule.onNodeWithTag("owner-profile-building").performScrollTo().assertTextContains("Immeuble natif fixture")
  rule.onNodeWithTag("owner-profile-extra-toggle").performScrollTo().performClick()
  rule.onNodeWithTag("owner-profile-history-toggle").performScrollTo().performClick()
  rule.onNode(hasTestTag("owner-profile-history")).assertExists()
  rule.onNodeWithText("Adresse native · Bonamoussadi").performScrollTo().assertIsDisplayed()
  rule.onNodeWithTag("owner-profile-history-toggle").performScrollTo().performClick()
  rule.onNodeWithTag("owner-profile-photos-toggle").performScrollTo().performClick()
  rule.onNodeWithTag("owner-profile-photo-"+photo).performScrollTo().performClick()
  rule.waitUntil(15000){rule.onAllNodesWithTag("owner-profile-photo-preview").fetchSemanticsNodes().size==1}
  click("Fermer la photo")
  rule.onNodeWithTag("owner-profile-photo-preview").assertDoesNotExist()
  rule.onNodeWithTag("owner-property-profile-toggle").performScrollTo().performClick()
  api.property(s,"save_tenant_contact",event("membership_id" to p.getString("membership"),"phone" to "699000001","contact_name" to "Contact fixture","contact_phone" to "699000002","email" to "native-fixture@example.invalid","civilite" to "mme"))
  assertTrue(records("tenant_directory").any{it.getString("email")=="native-fixture@example.invalid"&&it.getString("civilite")=="mme"})
  api.property(s,"record_charge",event("unit_id" to unit,"kind" to "expense","description" to "Catégorie native","occurred_on" to "2026-11-20","amount" to 1200,"reference" to "NATIVE-CATEGORY","category" to "Entretien","provider_name" to "Prestataire natif"))
  assertTrue(records("charges").any{it.getString("reference")=="NATIVE-CATEGORY"&&it.getString("category")=="Entretien"&&it.getString("provider_name")=="Prestataire natif"})
  val principal=java.util.UUID.randomUUID().toString()
  api.property(s,"create_principal",JSONObject().put("event_id",principal).put("name","Propriétaire natif"))
  api.property(s,"assign_principal",event("unit_id" to unit,"principal_id" to principal,"effective_month" to "2026-12-01"))
  api.property(s,"save_month_target",event("month" to "2026-12-01","rent_target" to 50000))
  api.property(s,"record_commission_agreement",event("principal_id" to principal,"month" to "2026-12-01","basis" to "fixed","value" to 500,"contract_reference" to "Convention native synthétique","confirmed" to true))
  assertTrue(records("commission_agreements").any{it.getString("principal_id")==principal&&it.getInt("value")==500})
  click("Actualiser le patrimoine");click("Synthèse et calendrier");fill("finance-field-19","2026-11");visible("Entretien : 1200 FCFA");visible("Dépenses réelles : 21200 FCFA")
  fill("finance-field-19","2026-12");visible("Taux d’occupation en jours (parc actuel) : 100%");visible("Logements vacants pendant tout le mois : 0")
  financeSelect(principal);visible("Commission calculée (indicative, non prélevée) : 500 FCFA");visible("Exporter le rapport mensuel du propriétaire (CSV)")
  val reminder=api.property(s,"bulk_list").getJSONArray("reminders").let{a->(0 until a.length()).map{a.getJSONObject(it)}.first{it.getString("due_id")==ar&&it.getString("state")=="approved"}}
  assertTrue(runCatching{api.property(s,"prepare_reminder_share",JSONObject().put("reminder_id",reminder.getString("id")))}.isFailure)
  val fresh=java.util.UUID.randomUUID().toString()
  api.property(s,"draft_reminder",JSONObject().put("event_id",fresh).put("due_id",ar).put("level",2).put("tone","courteous").put("message_locale","fr"))
  api.property(s,"decide_reminder",event("reminder_id" to fresh,"decision" to "approved"))
  val prepared=api.property(s,"prepare_reminder_share",JSONObject().put("reminder_id",fresh));assertEquals("237699000001",prepared.getString("whatsapp_phone"))
  api.property(s,"queue_manual_reminder_email",event("reminder_id" to fresh,"confirmed" to true))
  api.property(s,"save_renewal_reminder",event("lease_id" to lease,"remind_on" to "2027-10-31"))
  assertTrue(api.property(s,"bulk_list").getJSONArray("renewal_reminders").let{a->(0 until a.length()).any{a.getJSONObject(it).getString("lease_id")==lease&&a.getJSONObject(it).getString("remind_on")=="2027-10-31"}})
  val journalToken=java.util.UUID.randomUUID().toString().replace("-","")+java.util.UUID.randomUUID().toString().replace("-","")
  val shareId=java.util.UUID.randomUUID().toString()
  api.property(s,"create_journal_share",JSONObject().put("event_id",shareId).put("month","2026-11").put("hours",24).put("token",journalToken).put("confirmed",true))
  api.property(s,"revoke_journal_share",event("share_id" to shareId))
  assertTrue(api.property(s,"bulk_list").getJSONArray("journal_shares").let{a->(0 until a.length()).any{a.getJSONObject(it).getString("id")==shareId&&a.getJSONObject(it).getBoolean("revoked")}})
  println("LOYABLE_NATIVE_N4_EXPANDED_BUSINESS_PASS")

  val duesForTenant=api.property(ts,"bulk_list").getJSONArray("dues")
  val payable=(0 until duesForTenant.length()).map{duesForTenant.getJSONObject(it)}.first{it.getLong("balance")>0}
  val payableId=payable.getString("id")
  rule.runOnIdle{declarationTenant.value=ts}
  readyTag("rent-declaration-form")
  rule.onNodeWithTag("rent-declaration-empty").assertDoesNotExist()
  rule.onNodeWithTag("rent-declaration-submit").assertIsNotEnabled()
  rule.onNodeWithTag("rent-declaration-due-picker").performScrollTo().performClick()
  rule.onNodeWithTag("advanced-choice-Échéance-"+payableId).performClick()
  fill("advanced-amount","1000")
  rule.onNodeWithTag("rent-declaration-channel").performScrollTo().performClick()
  click("MTN MoMo")
  fill("advanced-ref","NATIVE-DECL-FILLED")
  rule.onNodeWithTag("rent-declaration-submit").assertIsEnabled()
  rule.runOnIdle{
   val window=rule.activity.window
   androidx.core.view.WindowCompat.getInsetsController(window,window.decorView).hide(androidx.core.view.WindowInsetsCompat.Type.ime())
  }
  rule.onNodeWithTag("rent-declaration-form").performScrollTo()
  captureLivingPng("tenant-declaration-due.png")
  rule.onNodeWithTag("rent-declaration-submit").performScrollTo().performClick()
  visible("NATIVE-DECL-FILLED")
  val declarations=api.property(ts,"bulk_list").getJSONArray("declarations")
  assertTrue((0 until declarations.length()).any{i->declarations.getJSONObject(i).let{
   it.getString("reference")=="NATIVE-DECL-FILLED"&&it.getString("state")=="pending"&&it.getLong("amount")==1000L
  }})

  val tenantReceipt=tenantHistory.let{items->(0 until items.length()).map{items.getJSONObject(it)}
   .first{it.getString("lookup_id")==q.getString("lookup_id")}}
  rule.runOnIdle{receiptPreview.value=tenantReceipt}
  rule.onNodeWithTag("living-receipt-story-open").assertIsDisplayed().performClick()
  readyTag("receipt-detail-download-pdf")
  rule.onNodeWithTag("receipt-detail-download-pdf").assertIsDisplayed().assertHasClickAction()
  rule.onNodeWithTag("receipt-detail-share-pdf").assertIsDisplayed().assertHasClickAction()
  rule.onNodeWithText("Télécharger la quittance (PNG)").assertDoesNotExist()
  captureLivingPng("tenant-receipt-detail.png")
  rule.onNodeWithTag("receipt-detail-image-options").performScrollTo().performClick()
  rule.onNodeWithText("Télécharger la quittance (PNG)").assertHasClickAction()
  rule.onNodeWithTag("living-receipt-story-close").performScrollTo().performClick()
  rule.waitUntil(15000){rule.onAllNodesWithTag("living-receipt-story-detail").fetchSemanticsNodes().isEmpty()}
  rule.onNodeWithTag("living-receipt-story-open").assertIsDisplayed()

  // Use the already authenticated tenant and server-backed lease/dues, not the empty home fixture.
  rule.runOnIdle{tenantOverview.value=true}
  readyTag("living-home-business")
  visible("Prochaine échéance")
  val nextDate=java.time.LocalDate.parse("2027-01-31")
  val expectedDate=nextDate.format(java.time.format.DateTimeFormatter.ofLocalizedDate(java.time.format.FormatStyle.MEDIUM).withLocale(java.util.Locale.FRENCH))
  rule.onNodeWithText(expectedDate,substring=true).assertIsDisplayed()
  rule.onNodeWithText(loyableHomeMoney(45000,"fr")).assertIsDisplayed()
  captureLivingPng("tenant-active-rent-summary.png")

  val qt=ReceiptRender.compose(rule.activity,discharge);try{val qPixels=IntArray(255*255);qt.getPixels(qPixels,0,255,705,1120,255,255);assertEquals(ReceiptRender.link(discharge),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(255,255,qPixels)))).text)}finally{qt.recycle()}
 }
 @Test fun tenantUniversalAccountAndMembership(){
  val f=fixture();val api=api(f);val landlord=f.getJSONObject("landlord")
  val initial=api.login(landlord.getString("login"),landlord.getString("password"),true)
  val qrCode=api.tenantAction(initial,"landlord_qr_generate").getString("code");assertEquals(qrCode,api.tenantAction(initial,"landlord_qr_status").getString("code"))
  val stickerLink=TenantEntry.landlordLink(qrCode)
  val plain=LandlordSticker.compose(rule.activity,stickerLink,"naxa",null);val named=LandlordSticker.compose(rule.activity,stickerLink,"owner","Résidence Les Palmiers")
  assertEquals(1055,plain.width);assertEquals(1491,plain.height)
  val qrPixels=IntArray(436*436);plain.getPixels(qrPixels,0,436,309,599,436,436)
  assertEquals(stickerLink,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(436,436,qrPixels)))).text)
  val pa=IntArray(1055*1491);val pb=IntArray(pa.size);plain.getPixels(pa,0,1055,0,0,1055,1491);named.getPixels(pb,0,1055,0,0,1055,1491)
  var changedPixels=0;for(i in pa.indices)if(pa[i]!=pb[i]){assertTrue(i%1055 in 180..874&&i/1055 in 220..252);changedPixels++};assertTrue(changedPixels>100)
  val png=java.io.ByteArrayOutputStream();LandlordSticker.png(named,png);val bytes=png.toByteArray();assertEquals(1055,android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.size).width)
  val file=java.io.File.createTempFile("sticker-ci",".pdf",rule.activity.cacheDir);try{file.outputStream().use{LandlordSticker.pdf(named,it)};val fd=android.os.ParcelFileDescriptor.open(file,android.os.ParcelFileDescriptor.MODE_READ_ONLY);android.graphics.pdf.PdfRenderer(fd).use{renderer->assertEquals(1,renderer.pageCount);renderer.openPage(0).use{page->assertEquals(595,page.width);assertEquals(842,page.height)}}}finally{file.delete()}
  plain.recycle();named.recycle()
  lateinit var current:MutableState<NativeSession>
  rule.setContent{MaterialTheme{current=remember{mutableStateOf(initial)};Column(Modifier.verticalScroll(rememberScrollState())){key(current.value.member){if(current.value.role=="owner")TenantAccounts(api,current.value,"fr") else {TenantMemberships(api,current.value,"fr",qrCode);PrivateDraftPanel(current.value,"fr")}}}}}
  readyTag("tenant-qr-png");readyTag("tenant-qr-pdf");readyTag("landlord-qr-png");readyTag("landlord-qr-pdf")
  val universal=TenantEntry.universalBitmap();val universalPng=java.io.ByteArrayOutputStream();LandlordSticker.png(universal,universalPng);val exported=android.graphics.BitmapFactory.decodeByteArray(universalPng.toByteArray(),0,universalPng.size());val exportedPixels=IntArray(exported.width*exported.height);exported.getPixels(exportedPixels,0,exported.width,0,0,exported.width,exported.height);assertEquals(TenantEntry.LINK,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(exported.width,exported.height,exportedPixels)))).text);universal.recycle();exported.recycle()
  // Exercise the real Android Storage Access Framework, not only renderer output.
  val automation=InstrumentationRegistry.getInstrumentation().uiAutomation
  fun shellBytes(command:String)=android.os.ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command)).use{it.readBytes()}
  fun saveUsingPicker(tag:String,filename:String,expected:String,success:String){
   require(filename.matches(Regex("[A-Za-z0-9._-]+")))
   shellBytes("rm -f /sdcard/Download/"+filename)
   readyTag(tag);rule.onNodeWithTag(tag).performScrollTo().assertIsEnabled().performClick()
   val deadline=System.currentTimeMillis()+20000
   var saved=false
   while(!saved&&System.currentTimeMillis()<deadline){
    val root=automation.rootInActiveWindow
    if(root!=null&&root.packageName?.toString()?.contains("documentsui",ignoreCase=true)==true){
     val candidates=listOf("Save","SAVE","Enregistrer","ENREGISTRER").flatMap{root.findAccessibilityNodeInfosByText(it)}.filter{it.text?.toString()?.equals("save",true)==true||it.text?.toString()?.equals("enregistrer",true)==true}
     for(candidate in candidates){var node:android.view.accessibility.AccessibilityNodeInfo?=candidate;while(node!=null){if(node.isClickable&&node.isEnabled&&node.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_CLICK)){saved=true;break};node=node.parent};if(saved)break}
    }
    if(!saved)Thread.sleep(250)
   }
   assertTrue("Android document picker Save action: "+filename,saved)
   visible(success)
   val bytes=shellBytes("cat /sdcard/Download/"+filename)
   assertTrue("Nonempty system-exported document: "+filename,bytes.size>100)
   val bitmap=if(filename.endsWith(".pdf")){
    assertTrue(String(bytes.take(4).toByteArray(),Charsets.US_ASCII)=="%PDF")
    val temp=java.io.File.createTempFile("qr-export-ci",".pdf",rule.activity.cacheDir)
    try{temp.writeBytes(bytes);val fd=android.os.ParcelFileDescriptor.open(temp,android.os.ParcelFileDescriptor.MODE_READ_ONLY);android.graphics.pdf.PdfRenderer(fd).use{renderer->assertEquals(1,renderer.pageCount);renderer.openPage(0).use{page->android.graphics.Bitmap.createBitmap(page.width*2,page.height*2,android.graphics.Bitmap.Config.ARGB_8888).also{it.eraseColor(android.graphics.Color.WHITE);page.render(it,null,null,android.graphics.pdf.PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)}}}}finally{temp.delete()}
   }else requireNotNull(android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.size))
   try{
    val area=if(expected==TenantEntry.LINK)bitmap else android.graphics.Bitmap.createBitmap(bitmap,bitmap.width*309/1055,bitmap.height*599/1491,bitmap.width*436/1055,bitmap.height*436/1491)
    try{val px=IntArray(area.width*area.height);area.getPixels(px,0,area.width,0,0,area.width,area.height);assertEquals(expected,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(area.width,area.height,px)))).text)}finally{if(area!==bitmap)area.recycle()}
   }finally{bitmap.recycle();shellBytes("rm -f /sdcard/Download/"+filename)}
  }
  saveUsingPicker("tenant-qr-png","LOYABLE-QR-locataire.png",TenantEntry.LINK,"QR enregistré")
  saveUsingPicker("tenant-qr-pdf","LOYABLE-QR-locataire.pdf",TenantEntry.LINK,"QR enregistré")
  saveUsingPicker("landlord-qr-png","LOYABLE-sticker-bailleur.png",stickerLink,"Sticker enregistré")
  saveUsingPicker("landlord-qr-pdf","LOYABLE-sticker-bailleur.pdf",stickerLink,"Sticker enregistré")
  android.util.Log.i("LoyableQualification","LOYABLE_SYSTEM_QR_EXPORT_PASS: four actual Android documents decoded")
  val link=text("tenant-link");assertEquals(TenantEntry.LINK,link);val matrix=TenantEntry.matrix();val pixels=IntArray(matrix.width*matrix.height){i->if(matrix[i%matrix.width,i/matrix.width])0xff000000.toInt() else -1};assertEquals(link,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(matrix.width,matrix.height,pixels)))).text)
  readyTag("tenant-name");fill("tenant-name","Native universal fixture tenant");rule.onNodeWithTag("tenant-site-"+initial.sites.single().id).performScrollTo().performClick();click("Créer un compte personnel")
  val id=text("tenant-login");val pw=text("tenant-password");assertEquals(link,text("tenant-link"));click("Masquer définitivement")
  val entered=api.login(id,pw,true);assertTrue(entered.role=="tenant"&&entered.org!=initial.org&&entered.mustChange&&entered.sites.isEmpty())
  val nextPassword="Native-Tenant!"+java.util.UUID.randomUUID()
  val changed=api.changePassword(entered,pw,nextPassword,true)
  assertFalse(changed.legalAccepted)
  for(kind in listOf("terms","privacy")){try{api.acceptLegal(changed.access,kind,"2026-11-v1","fr");fail("Retired legal action accepted")}catch(e:AuthFailure){assertEquals(400,e.status)}}
  for(step in listOf("discovery","tour"))api.onboard(changed.access,step)
  val ready=api.refresh(requireNotNull(changed.refresh));assertTrue(!ready.legalAccepted&&ready.discoveryCompleted&&ready.tourCompleted)
  rule.runOnIdle{current.value=ready};click("Accepter");visible("Native owner fixture — Native fixture site — Actif")
  rule.waitUntil(20000){rule.onAllNodesWithTag("private-draft-text").fetchSemanticsNodes().any{!it.config.contains(SemanticsProperties.Disabled)}}
  fill("private-draft-text","Brouillon natif de qualification");click("Enregistrer sur cet appareil");visible("Enregistré sur cet appareil — non transmis")
  fun ownerMembership():JSONObject{val rows=api.tenantAction(initial,"tenant_list").getJSONArray("memberships");val matches=(0 until rows.length()).map{rows.getJSONObject(it)}.filter{it.getString("login_id")==id};assertEquals("Exactly one membership for fixture tenant",1,matches.size);return matches.single()}
  val membership=ownerMembership();val mid=membership.getString("id");assertEquals("active",membership.getString("state"))
  val refresh="tenant-membership-refresh";val endTag="tenant-membership-end-"+mid;val question="tenant-membership-end-question-"+mid;val confirm="tenant-membership-end-confirm-"+mid;val cancel="tenant-membership-end-cancel-"+mid
  fun tap(tag:String){readyTag(tag);rule.onNodeWithTag(tag).performScrollTo().assertIsEnabled().performClick()}
  rule.runOnIdle{current.value=initial};tap(refresh)
   try{readyTag(endTag)}catch(e:Exception){val state=ownerMembership().getString("state");val denied=rule.onAllNodesWithText("Demande non aboutie").fetchSemanticsNodes().size;val endNodes=rule.onAllNodesWithTag(endTag,useUnmergedTree=true).fetchSemanticsNodes().size;throw AssertionError("Membership end readiness: state=$state denied=$denied endNodes=$endNodes",e)}
  rule.onNodeWithTag(confirm).assertDoesNotExist()
  tap(endTag);readyTag(confirm);rule.onNodeWithTag(question).assertTextContains("Confirmer la fin du rattachement ?")
  assertEquals("active",ownerMembership().getString("state"))
  tap(cancel);readyTag(endTag);rule.onNodeWithTag(confirm).assertDoesNotExist();assertEquals("active",ownerMembership().getString("state"))
  tap(endTag);readyTag(confirm);tap(confirm)
  rule.waitUntil(20000){rule.onAllNodesWithTag(question).fetchSemanticsNodes().isEmpty()&&rule.onAllNodesWithText("Terminé",substring=true).fetchSemanticsNodes().isNotEmpty()}
  rule.onNodeWithText("Demande non aboutie").assertDoesNotExist();rule.onNodeWithTag(endTag).assertDoesNotExist();assertEquals("ended",ownerMembership().getString("state"))
  val restored=api.refresh(requireNotNull(ready.refresh));assertEquals(ready.member,restored.member)
  rule.runOnIdle{current.value=restored};visible("Native owner fixture — Native fixture site — Terminé")
  rule.waitUntil(20000){runCatching{rule.onNodeWithTag("private-draft-text").assertTextContains("Brouillon natif de qualification")}.isSuccess}
  visible("Enregistré sur cet appareil — non transmis")
  click("Supprimer le brouillon");rule.waitUntil(15000){rule.onAllNodesWithText("Enregistré sur cet appareil — non transmis").fetchSemanticsNodes().isEmpty()}
  assertEquals("",PrivateDraftStore(rule.activity.applicationContext).load(restored).text)
 }

 // Capture the same native entry composable used by MainActivity, with real isolated auth and no customer data.
 private fun captureLivingDashboard(api:LoyableAuth,id:String,password:String,role:String){
  rule.activity.getSharedPreferences("loyable_locale",android.content.Context.MODE_PRIVATE).edit().putString("locale","fr").putBoolean("dark",false).commit()
  SessionVault(rule.activity).clear()
  rule.setContent{LoyableEntry(0,apiOverride=api)}
  readyTag("living-login-id")
  if(role=="owner")for(asset in listOf(LoyableStartupTimeline.BRAND_ASSET,LoyableStartupTimeline.PRODUCT_ASSET)){
   val bitmap=rule.activity.assets.open(asset).use{android.graphics.BitmapFactory.decodeStream(it)}
   assertNotNull("Bundled startup logo: "+asset,bitmap)
   assertTrue("Transparent startup logo: "+asset,bitmap!!.hasAlpha())
   bitmap.recycle()
  }
  rule.waitUntil(30000){rule.onAllNodesWithTag("living-photo-"+LOYABLE_LOGIN_PHOTO,useUnmergedTree=true).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag("living-login-hero").assertExists()
  rule.onNodeWithTag("living-login-frame").assertExists()
  rule.onNodeWithTag("living-login-fixed").assertExists()
  rule.onNodeWithTag("living-entry-scroll").assertDoesNotExist()
  rule.onNodeWithText("Living Experience").assertDoesNotExist()
  rule.onNodeWithText("Marketplace immobilière").assertDoesNotExist()
  rule.onNodeWithText("FAQ").assertDoesNotExist()
  rule.onNodeWithTag("living-login-tagline").assertExists()
  rule.onNodeWithText("Accéder à votre espace propriétaire").assertIsDisplayed()
  rule.onNodeWithTag("living-theme-transition").assertDoesNotExist()
  rule.onNodeWithTag("living-language-menu").assertHasClickAction()
  if(role=="owner"){
   val toggle=rule.onNodeWithTag("living-theme-toggle")
   toggle.assertHasClickAction().assertIsDisplayed()
   assertEquals("Mode jour",toggle.fetchSemanticsNode().config[SemanticsProperties.StateDescription])
   val automation=InstrumentationRegistry.getInstrumentation().uiAutomation
   fun shell(command:String):String=android.os.ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command)).bufferedReader().use{it.readText().trim()}
   val oldScale=shell("settings get global animator_duration_scale")
   val movie="/sdcard/Download/loyable-theme-motion.mp4"
   shell("rm -f "+movie)
   try{
    shell("settings put global animator_duration_scale 1")
    rule.waitUntil(10000){android.animation.ValueAnimator.areAnimatorsEnabled()}
    val record=automation.executeShellCommand("screenrecord --time-limit 8 "+movie)
    try{
     Thread.sleep(500)
     rule.mainClock.autoAdvance=false
     fun advanceMotion(){
      val started=android.os.SystemClock.elapsedRealtime()
      var advanced=0L
      while(advanced<800){
       val elapsed=(android.os.SystemClock.elapsedRealtime()-started).coerceAtMost(800L)
       val target=elapsed/16*16
       if(target>advanced){rule.mainClock.advanceTimeBy(target-advanced);advanced=target}
       else Thread.sleep(2)
      }
     }
     toggle.performClick();advanceMotion()
     rule.mainClock.autoAdvance=true
     rule.waitUntil(15000){toggle.fetchSemanticsNode().config[SemanticsProperties.StateDescription]=="Mode nuit"&&rule.onAllNodesWithTag("living-theme-transition").fetchSemanticsNodes().isEmpty()}
     captureLivingPng("login-night.png")
     // Separate both actual transitions in wall-clock time for the recorder.
     // Credentials are still absent. Keep the >=4 second evidence requirement.
     Thread.sleep(3000)
     rule.mainClock.autoAdvance=false
     toggle.performClick();advanceMotion()
     rule.mainClock.autoAdvance=true
     rule.waitUntil(15000){toggle.fetchSemanticsNode().config[SemanticsProperties.StateDescription]=="Mode jour"&&rule.onAllNodesWithTag("living-theme-transition").fetchSemanticsNodes().isEmpty()}
     captureLivingPng("login-day.png")
    }finally{
     // Wait for the bounded recording to finish before any fixture credentials are entered.
     rule.mainClock.autoAdvance=true
     android.os.ParcelFileDescriptor.AutoCloseInputStream(record).use{it.readBytes()}
    }
   }finally{
    rule.mainClock.autoAdvance=true
    if(oldScale=="null")shell("settings delete global animator_duration_scale") else shell("settings put global animator_duration_scale "+oldScale)
   }
  }
  val contact=rule.onNodeWithTag("living-login-contact-naxa").fetchSemanticsNode().config[SemanticsProperties.Text].single()
  assertEquals("Vous n’avez pas encore de compte ? Contactez NAXA",contact.text)
  val link=contact.getLinkAnnotations(0,contact.length).single()
  assertEquals("Contactez NAXA",contact.text.substring(link.start,link.end))
  assertEquals(LOYABLE_NAXA_WHATSAPP,(link.item as androidx.compose.ui.text.LinkAnnotation.Url).url)
  if(role=="owner")captureLivingPng("login-owner.png")
  assertEquals("https://wa.me/237681972237",LOYABLE_NAXA_WHATSAPP)
  rule.onNodeWithTag("living-login-id").assertIsDisplayed().performTextReplacement(id)
  rule.onNodeWithTag("living-login-password").assertIsDisplayed().performTextReplacement(password)
  val loginAction=hasText("Se connecter") and hasClickAction() and isEnabled()
  rule.waitUntil(15000){rule.onAllNodes(loginAction).fetchSemanticsNodes().size==1}
  rule.onNode(loginAction).assertIsDisplayed().performClick()
  readyTag("living-pin");fill("living-pin","4826")
  if(rule.onAllNodesWithTag("living-pin-confirm").fetchSemanticsNodes().isNotEmpty()){
   fill("living-pin-confirm","4826");click("Enregistrer mon code")
  }else click("Déverrouiller")
  try{rule.waitUntil(30000){rule.onAllNodesWithTag("living-hero-"+role,useUnmergedTree=true).fetchSemanticsNodes().size==1}}catch(e:Exception){
   val tags=listOf("living-login-id","living-pin","living-pin-confirm","living-authenticated-scroll","living-entry-scroll","living-nav-0","living-route-0","living-hero-"+role)
   val counts=tags.associateWith{rule.onAllNodesWithTag(it,useUnmergedTree=true).fetchSemanticsNodes().size}
   throw AssertionError("Dashboard readiness ($role): $counts",e)
  }
  rule.waitForIdle()
  rule.onNodeWithTag("living-nav-0").assertHasClickAction()
  rule.onNodeWithTag("living-nav-1").assertHasClickAction()
  rule.onNodeWithTag("living-nav-4").assertDoesNotExist()
  rule.onNodeWithTag("living-drawer-open").assertHasClickAction()
  // Check the actual measured authenticated header, not merely the presence of the image.
  val brand=rule.onNodeWithTag("living-header-wordmark").assertIsDisplayed().fetchSemanticsNode().boundsInRoot
  val density=rule.activity.resources.displayMetrics.density
  assertTrue("Header logo must retain at least 96dp of horizontal space",brand.width>=96*density)
  assertTrue("Header logo must retain at least 36dp of vertical space",brand.height>=36*density)
  listOf("living-drawer-open","living-notifications","living-context-menu").forEach{tag->
   val control=rule.onNodeWithTag(tag).assertIsDisplayed().assertHasClickAction().fetchSemanticsNode().boundsInRoot
   val overlaps=brand.left<control.right&&brand.right>control.left&&brand.top<control.bottom&&brand.bottom>control.top
   assertFalse("Header wordmark overlaps "+tag,overlaps)
   assertTrue("Header touch target $tag is ${control.width/density}×${control.height/density}dp; expected 48dp",control.width>=48*density-1&&control.height>=48*density-1)
  }
  rule.onNodeWithTag("living-drawer-open").performClick()
  rule.waitForIdle()
  listOf("living-language-menu","living-profile-avatar","living-drawer-theme").forEach{rule.onNodeWithTag(it).performScrollTo().assertIsDisplayed().assertHasClickAction()}
  captureLivingPng("dashboard-drawer-"+role+".png")
  android.os.ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("input keyevent 4")).use{it.readBytes()}
  rule.waitForIdle()
  assertDirectDestinations(role)
  val firstHomeAction=rule.onNodeWithTag("living-quick-0").assertIsDisplayed().assertIsEnabled()
  val firstBounds=firstHomeAction.fetchSemanticsNode().boundsInRoot
  val fixedDock=rule.onNodeWithTag("living-fixed-dock").fetchSemanticsNode().boundsInRoot
  assertTrue("Primary role action must be visible above the dock",firstBounds.height>0f&&firstBounds.bottom<=fixedDock.top+1f)
  captureLivingPng("dashboard-"+role+".png")
  if(role=="tenant"){
   rule.onNodeWithText("Vos loyers et quittances").assertIsDisplayed()
   firstHomeAction.assertTextEquals("Mes loyers").performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("tenant-rent-documents").assertIsSelected()
   rule.onNodeWithTag("living-nav-0").performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-home-declare-payment").assertIsDisplayed().performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("tenant-rent-declarations").assertIsSelected()
   rule.onNodeWithTag("tenant-rent-declarations-panel").assertExists()
   readyTag("rent-declaration-empty")
   rule.onNodeWithTag("rent-declaration-form").assertDoesNotExist()
   rule.onNodeWithTag("rent-declaration-submit").assertDoesNotExist()
   val emptyState=rule.onNodeWithTag("rent-declaration-empty").assertIsDisplayed().fetchSemanticsNode().boundsInRoot
   val dockBottom=rule.onNodeWithTag("living-fixed-dock").fetchSemanticsNode().boundsInRoot.bottom
   captureLivingPng("tenant-declaration-form.png")
   assertTrue("Empty declaration bottom: "+(emptyState.bottom/dockBottom)+" of usable height (max 0.58)",emptyState.bottom<=dockBottom*0.58f)
  }
  rule.onNodeWithTag("living-nav-0").performClick()
  rule.onNodeWithTag("living-bottom-bar").performTouchInput{swipeLeft(startX=width*.80f,endX=width*.20f,durationMillis=350)}
  rule.waitForIdle()
  rule.onNodeWithTag("living-route-heading-1").assertIsDisplayed()
  rule.onNodeWithTag("living-nav-0").performClick()
  for(destination in listOf(1,2,3,4,0)){
   if(destination==4){rule.onNodeWithTag("living-drawer-open").performClick();rule.waitForIdle();rule.onNodeWithTag("living-drawer-4").performClick()}else rule.onNodeWithTag("living-nav-"+destination).performClick()
   rule.waitForIdle()
   val heading=if(destination==0)"living-hero-"+role else "living-route-heading-"+destination
   rule.onNodeWithTag("living-route-"+destination).assertExists()
   rule.onNodeWithTag(heading).assertIsDisplayed()
   (0..4).filter{it!=destination}.forEach{other->rule.onNodeWithTag("living-route-"+other).assertIsNotDisplayed()}
   if(destination==4){
    rule.onNodeWithTag("living-profile-summary").assertIsDisplayed()
    rule.onNodeWithTag("living-profile-choose").assertIsDisplayed()
    rule.onNodeWithTag("living-profile-camera").assertDoesNotExist()
    rule.onNodeWithTag("living-profile-options").performScrollTo().assertIsDisplayed().performClick()
    rule.onNodeWithTag("living-profile-camera").performScrollTo().assertIsDisplayed()
    rule.onNodeWithTag("living-profile-options").performScrollTo().performClick()
    rule.onNodeWithTag("living-profile-camera").assertDoesNotExist()
    rule.onNodeWithTag("living-account-preferences").assertExists()
    rule.onNodeWithTag(heading).performScrollTo().assertIsDisplayed()
   }
   if(role=="tenant"&&destination in 1..4){
    val tag=listOf("","tenant-home-card","tenant-rent-card","tenant-services-card","tenant-account-card")[destination]
    rule.onNodeWithTag(tag).assertExists()
    if(destination==1){
     rule.onNodeWithTag("tenant-housing-content").assertIsDisplayed()
     rule.waitUntil(12_000){
      rule.onAllNodesWithTag("tenant-housing-property").fetchSemanticsNodes().isNotEmpty() ||
       rule.onAllNodesWithTag("tenant-housing-empty").fetchSemanticsNodes().isNotEmpty()
     }
     rule.onNodeWithText("Mes dossiers locatifs").assertDoesNotExist()
     rule.onNodeWithTag("living-home-target").assertIsDisplayed()
    }
    captureLivingPng(listOf("","tenant-home.png","tenant-rent.png","tenant-services.png","tenant-account.png")[destination])
    if(destination==2){
     rule.onNodeWithTag("tenant-rent-declarations").assertIsDisplayed().assertIsSelected()
     rule.onNodeWithTag("tenant-rent-declarations-panel").assertExists()
     rule.onNodeWithTag("tenant-rent-documents").performClick().assertIsSelected()
     rule.onNodeWithTag("tenant-rent-documents-panel").assertExists()
     rule.onNodeWithTag("tenant-rent-declarations-panel").assertDoesNotExist()
     rule.onNodeWithTag("tenant-rent-declarations").assertIsDisplayed().performClick().assertIsSelected()
     rule.onNodeWithTag("tenant-rent-declarations-panel").assertExists()
     rule.onNodeWithTag("tenant-rent-documents-panel").assertDoesNotExist()
     captureLivingPng("tenant-rent-declarations.png")
     rule.onNodeWithTag("tenant-rent-documents").performClick().assertIsSelected()
     rule.onNodeWithTag("tenant-rent-documents-panel").assertExists()
    }
   }
   if(role=="tenant"&&destination==3)rule.onNodeWithText("Signalements et interventions").performScrollTo().assertIsDisplayed()
   if(role=="tenant"&&destination==1)rule.onNodeWithText("Signalements et interventions").assertIsNotDisplayed()
  }
  rule.onNodeWithTag("living-hero-"+role).assertIsDisplayed()
  val propertyShortcut=rule.onNodeWithTag("living-quick-1").performScrollTo().assertIsDisplayed().assertIsEnabled()
  rule.waitForIdle()
  val actionBounds=propertyShortcut.fetchSemanticsNode().boundsInRoot
  val dockBounds=rule.onNodeWithTag("living-fixed-dock").fetchSemanticsNode().boundsInRoot
  val viewportBounds=rule.onNodeWithTag("living-content-viewport").fetchSemanticsNode().boundsInRoot
  assertTrue("Root content viewport must end before the fixed dock",viewportBounds.bottom<=dockBounds.top+1f)
  assertTrue("Property shortcut must not be covered by navigation/assistance controls",actionBounds.bottom<=dockBounds.top+1f&&actionBounds.height>0f)
  captureLivingPng("shortcut-"+role+".png")
  propertyShortcut.performTouchInput{click()}
  rule.waitForIdle()
  // Fail at the actual routing boundary, before a hidden property form can satisfy readiness checks.
  rule.onNodeWithTag("living-nav-1").assertIsSelected().assertIsDisplayed()
  rule.onNodeWithTag("living-nav-0").assertIsNotSelected()
  rule.onNodeWithTag("living-route-heading-1",useUnmergedTree=true).assertExists()
  if(role=="owner"){
   // The property form is unique to the property module; assert the active route independently.
   // Compose's unmerged tree may not retain the enclosing route's tag as an ancestor.
   val propertyField=hasTestTag("property-field-7")
   try{
    rule.waitUntil(30000){rule.onAllNodesWithTag("property-snapshot-ready",useUnmergedTree=true).fetchSemanticsNodes().size==1}
    rule.waitUntil(30000){rule.onAllNodes(propertyField and isEnabled(),useUnmergedTree=true).fetchSemanticsNodes().size==1}
   }catch(e:Throwable){
    val tags=listOf("living-route-1","living-route-heading-1","property-list-refresh","property-snapshot-ready","property-field-7")
    val counts=tags.joinToString(","){tag->tag+"="+rule.onAllNodesWithTag(tag,useUnmergedTree=true).fetchSemanticsNodes().size}
    val unavailable=rule.onAllNodesWithText("Demande indisponible").fetchSemanticsNodes().size
    val enabled=rule.onAllNodes(propertyField and isEnabled(),useUnmergedTree=true).fetchSemanticsNodes().size
    val diagnostic="Property shortcut readiness: "+counts+" unavailable="+unavailable+" fieldEnabled="+enabled
    android.util.Log.e("LoyableQualification",diagnostic)
    throw AssertionError(diagnostic,e)
   }
   // Prove the active route using Material NavigationBar's selected semantics,
   // independent of transient semantics of a very tall scrollable layout.
   rule.onNodeWithTag("living-nav-1").assertIsSelected().assertIsDisplayed()
   rule.onNodeWithTag("living-nav-0").assertIsNotSelected()
   rule.onNodeWithTag("living-route-heading-1",useUnmergedTree=true).performScrollTo().assertIsDisplayed()
   val field=rule.onNode(propertyField,useUnmergedTree=true)
   // A site is now chosen in a menu. The closed selector must show its current value.
   val siteLabel="Native dashboard site"
   val siteSelector=rule.onNodeWithTag("owner-property-site")
   val propertySite=hasText(siteLabel,substring=false) and SemanticsMatcher("Property site choice"){node->
    node.config.getOrNull(SemanticsProperties.TestTag)?.startsWith("property-choice-")==true
   } and hasClickAction() and isEnabled()
   rule.onAllNodes(propertySite).assertCountEquals(0)
   siteSelector.performScrollTo().assertIsDisplayed().assertIsEnabled().performClick()
   rule.waitUntil(15000){rule.onAllNodes(propertySite).fetchSemanticsNodes().size==1}
   rule.onNode(propertySite).assertIsDisplayed().performClick()
   rule.onAllNodes(propertySite).assertCountEquals(0)
   siteSelector.assertTextContains(siteLabel)
   rule.onNodeWithTag("property-create-unit",useUnmergedTree=true).assertIsNotEnabled()
   rule.onNodeWithTag("living-route-heading-1",useUnmergedTree=true).performScrollTo().assertIsDisplayed()
   val panel=rule.onNodeWithTag("owner-property-create-panel",useUnmergedTree=true)
   panel.assertIsDisplayed()
   val panelTop=panel.fetchSemanticsNode().boundsInRoot.top
   val viewport=rule.onNodeWithTag("living-content-viewport").fetchSemanticsNode().boundsInRoot
   val create=rule.onNodeWithTag("property-create-unit",useUnmergedTree=true).assertIsDisplayed()
   val actionBounds=create.fetchSemanticsNode().boundsInRoot
   val actionWindow=create.fetchSemanticsNode().boundsInWindow
   val screenHeight=requireNotNull(InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()).let{bitmap->
    try{bitmap.height}finally{bitmap.recycle()}
   }
   captureLivingPng("owner-property-shortcut-form.png")
   assertTrue("Property form starts at $panelTop and action ends at ${actionBounds.bottom} (window ${actionWindow.bottom}); viewport=$viewport, screenHeight=$screenHeight",
    panelTop>=viewport.top&&actionBounds.bottom<=viewport.top+viewport.height/2f+1f&&actionWindow.bottom<=screenHeight/2f&&actionBounds.height>0f)
   rule.onNodeWithTag("owner-property-create-close").assertIsDisplayed().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f))
   field.performScrollTo().assertIsDisplayed().performTextReplacement("Brouillon synthétique non enregistré")
   rule.onNodeWithTag("property-create-unit",useUnmergedTree=true).performScrollTo().assertIsDisplayed().assertIsEnabled()
   rule.onNodeWithTag("living-nav-2").performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-nav-1").performClick()
   rule.waitForIdle()
   field.performScrollTo().assertIsDisplayed()
   assertEquals("Brouillon synthétique non enregistré",field.fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
   val scrollNode=rule.onNodeWithTag("living-authenticated-scroll")
   rule.onNodeWithTag("owner-property-buildings-toggle").performScrollTo().assertIsDisplayed()
   val beforeOverlay=scrollNode.fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange].value()
   assertTrue("Property form must have a nonzero scroll position",beforeOverlay>0f)
   rule.onNodeWithTag("living-notifications").assertHasClickAction().performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-direct-title-notifications").assertIsDisplayed()
   rule.onNodeWithTag("living-direct-back").performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-nav-1").assertIsSelected()
   assertEquals("Direct return restores the exact root scroll before any corrective scrolling",beforeOverlay,scrollNode.fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange].value(),1f)
   field.performScrollTo().assertIsDisplayed()
   assertEquals("Brouillon synthétique non enregistré",field.fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
   siteSelector.performScrollTo().assertTextContains(siteLabel)
   field.performScrollTo().performTextReplacement("")
   rule.onNodeWithTag("property-create-unit",useUnmergedTree=true).assertIsNotEnabled()

  }
  rule.onNodeWithTag("living-nav-0").performClick()
  rule.onNodeWithTag("living-hero-"+role).assertIsDisplayed()
  if(role=="tenant"){
   rule.onNodeWithTag("living-tenant-support").performScrollTo().assertIsDisplayed().assertHasClickAction().performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-direct-title-support").assertIsDisplayed()
   rule.onNodeWithTag("living-direct-support").assertIsDisplayed()
   rule.onNodeWithTag("living-direct-back").performClick()
  }
  rule.onNodeWithTag("living-nav-2").performClick()
  rule.onNodeWithTag("living-drawer-open").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-drawer-4").performScrollTo().performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-route-heading-4").assertIsDisplayed()
  rule.runOnIdle{rule.activity.onBackPressedDispatcher.onBackPressed()}
  rule.waitForIdle()
  rule.onNodeWithTag("living-route-heading-2").assertIsDisplayed()
  rule.runOnIdle{rule.activity.onBackPressedDispatcher.onBackPressed()}
  rule.waitForIdle()
  rule.onNodeWithTag("living-hero-"+role).assertIsDisplayed()
  // Contextual alternatives must use the same autonomous destinations and role policy.
  rule.onNodeWithTag("living-context-menu").assertIsDisplayed().performClick()
  rule.waitForIdle()
  val ownShortcuts=if(role=="owner")listOf("receipt","unit","expense") else listOf("rent","home","maintenance")
  val otherShortcuts=if(role=="owner")listOf("rent","home","maintenance") else listOf("receipt","unit","expense")
  ownShortcuts.forEach{rule.onNodeWithTag("living-context-shortcut-"+it).assertExists()}
  otherShortcuts.forEach{rule.onNodeWithTag("living-context-shortcut-"+it).assertDoesNotExist()}
  rule.onNodeWithTag("living-context-direct-faq").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-direct-title-faq").assertIsDisplayed()
  rule.onNodeWithTag("living-direct-back").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-hero-"+role).assertIsDisplayed()
  rule.onNodeWithTag("living-nav-3").performClick()
  rule.onNodeWithTag("living-context-menu").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-context-direct-support").assertExists()
  if(role=="owner")rule.onNodeWithTag("living-context-direct-security").assertExists()
  else rule.onNodeWithTag("living-context-direct-security").assertDoesNotExist()
  rule.onNodeWithTag("living-context-direct-support").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-direct-title-support").assertIsDisplayed()
  rule.onNodeWithTag("living-direct-back").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-nav-3").assertIsSelected()
  rule.onNodeWithTag("living-nav-0").performClick()
 }
 private fun assertDirectDestinations(role:String){
  val common=listOf("faq" to "FAQ","notifications" to "Notifications","archive" to "Archives documentaires","support" to "Assistance")
  val restricted=listOf("backup" to "Sauvegarde","security" to "Vidéosurveillance","subscription" to "Mon abonnement","collaborators" to "Collaborateurs")
  for((id,title) in common+(if(role=="owner")restricted else emptyList())){
   rule.onNodeWithTag("living-drawer-open").performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-drawer-secondary-"+id).performScrollTo().assertIsDisplayed().performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-direct-title-"+id).assertIsDisplayed().assertTextEquals(title)
   rule.onNodeWithTag("living-direct-"+id).assertIsDisplayed()
   rule.onNodeWithTag("living-route-heading-4").assertIsNotDisplayed()
   rule.onNodeWithTag("living-hero-"+role).assertIsNotDisplayed()
   // Verify a real module control, not a marker on the enclosing route.
   when(id){
    "notifications"->rule.onNodeWithTag("living-notification-refresh").assertIsDisplayed().assertHasClickAction()
    "archive"->rule.onNodeWithTag("living-archive-refresh").assertIsDisplayed().assertHasClickAction()
    "support"->{
     rule.onNodeWithTag("living-support-category").assertIsDisplayed().assertHasClickAction().assertTextContains("Catégorie : Compte")
     rule.onNodeWithTag("living-support-subject").assertIsDisplayed()
    }
    "security"->rule.onNodeWithTag("living-security-gateway").assertIsDisplayed()
    "backup"->rule.onNodeWithText("Connecter Google Drive").assertIsDisplayed().assertHasClickAction()
    "subscription"->rule.onNodeWithText("Choisissez votre formule").assertIsDisplayed()
    "collaborators"->{
     rule.onNodeWithTag("owner-collaborator-name").assertDoesNotExist()
     rule.onNodeWithTag("owner-collaborator-create").assertIsDisplayed().performClick()
     rule.onNodeWithTag("owner-collaborator-name").assertIsDisplayed()
     rule.onNodeWithTag("owner-collaborator-submit").assertIsNotEnabled()
     rule.onNodeWithTag("owner-collaborator-recovery").performScrollTo().performClick()
     rule.onNodeWithTag("owner-collaborator-name").assertDoesNotExist()
     rule.onNodeWithTag("owner-collaborator-recovery-panel").assertExists()
     rule.onNodeWithTag("owner-collaborator-recovery").performScrollTo().performClick()
     rule.onNodeWithTag("owner-collaborator-recovery-panel").assertDoesNotExist()
     rule.onNodeWithTag("living-direct-title-collaborators").assertIsDisplayed()
    }
   }
   captureLivingPng("direct-"+role+"-"+id+".png")
   if(id=="faq"){
    rule.onNodeWithTag("living-faq-search").assertIsDisplayed()
    rule.onNodeWithText("Comment accéder à mon compte ?").assertIsDisplayed().performClick()
    rule.onNodeWithText("Utilisez votre identifiant LOYABLE. En cas de perte d'accès, demandez une récupération.").assertIsDisplayed()
   }
   rule.onNodeWithTag("living-direct-back").assertIsDisplayed().performClick()
   rule.waitForIdle()
   rule.onNodeWithTag("living-direct-"+id).assertDoesNotExist()
   rule.onNodeWithTag("living-hero-"+role).assertIsDisplayed()
  }
  if(role=="tenant"){
   rule.onNodeWithTag("living-drawer-open").performClick()
   rule.waitForIdle()
   restricted.forEach{(id,_)->rule.onNodeWithTag("living-drawer-secondary-"+id).assertDoesNotExist()}
   rule.runOnIdle{rule.activity.onBackPressedDispatcher.onBackPressed()}
   rule.waitForIdle()
  }
  // Validate origin preservation outside the home screen, via both return mechanisms.
  rule.onNodeWithTag("living-nav-2").performClick()
  rule.onNodeWithTag("living-route-heading-2").assertIsDisplayed()
  rule.onNodeWithTag("living-notifications").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-direct-title-notifications").assertIsDisplayed()
  rule.runOnIdle{rule.activity.onBackPressedDispatcher.onBackPressed()}
  rule.waitForIdle()
  rule.onNodeWithTag("living-route-heading-2").assertIsDisplayed()
  rule.onNodeWithTag("living-drawer-open").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-drawer-secondary-faq").performScrollTo().performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-faq-search").assertIsDisplayed()
  // Stack a second real direct destination, then return through both layers.
  rule.onNodeWithTag("living-notifications").assertHasClickAction().performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-direct-title-notifications").assertIsDisplayed()
  rule.runOnIdle{rule.activity.onBackPressedDispatcher.onBackPressed()}
  rule.waitForIdle()
  rule.onNodeWithTag("living-faq-search").assertIsDisplayed()
  rule.onNodeWithTag("living-direct-back").performClick()
  rule.waitForIdle()
  rule.onNodeWithTag("living-route-heading-2").assertIsDisplayed()
  rule.onNodeWithTag("living-nav-0").performClick()
  rule.onNodeWithTag("living-hero-"+role).assertIsDisplayed()
 }
 private fun captureLivingPng(name:String){
  rule.waitForIdle()
  val output=InstrumentationRegistry.getArguments().getString("additionalTestOutputDir")
  val dir=if(!output.isNullOrBlank())java.io.File(output) else requireNotNull(rule.activity.getExternalFilesDir("living-evidence"))
  assertTrue(dir.isDirectory||dir.mkdirs())
  val png=requireNotNull(InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot())
  try{java.io.File(dir,name).outputStream().use{assertTrue(png.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it))}}finally{png.recycle()}
 }
 @Test fun photoDetailNativeWindow(){
  // Synthetic frame, no personal photo or hardware permission required.
  val raw=android.graphics.Bitmap.createBitmap(640,480,android.graphics.Bitmap.Config.ARGB_8888)
  try{
   raw.eraseColor(android.graphics.Color.BLUE)
   val encoded=normalizeProfileBitmap(raw)
   val bytes=android.util.Base64.decode(encoded,android.util.Base64.DEFAULT)
   assertTrue(bytes.isNotEmpty()&&bytes.size<=262144)
   val normalized=requireNotNull(android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.size))
   try{assertEquals(384,normalized.width);assertEquals(384,normalized.height)}finally{normalized.recycle()}
   assertFalse(raw.isRecycled)
  }finally{raw.recycle()}

  rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){LivingPhotoNavigator(androidx.compose.ui.graphics.ImageBitmap(64,64),"fixture","Photo de test","fr",true)}}}
  // Verify explicit memory owners cannot alias or seed a new authorization scope.
  rule.runOnIdle{
   val property=PropertyWorkspaceDraft(0)
   val finance=PropertyWorkspaceDraft(2)
   property.label.value="synthetic property"
   property.tab.intValue=1
   // Property/finance drafts intentionally share a session journal, not their form fields.
   val sharedWorkspace=PropertyWorkspaceState()
   val event=PropertyPendingMutation("create_unit","{}",java.util.UUID.randomUUID().toString(),property,attempted=true)
   sharedWorkspace.pending.value=event
   finance.amount.value="12500"
   assertEquals("",finance.label.value)
   assertEquals("",property.amount.value)
   assertEquals(2,finance.tab.intValue)
   assertSame(property,sharedWorkspace.pending.value?.origin)
   assertNotSame(finance,sharedWorkspace.pending.value?.origin)
   assertEquals(event.id,sharedWorkspace.pending.value?.id)
   val fresh=PropertyWorkspaceDraft(0)
   assertEquals("",fresh.label.value)
   assertEquals(0,fresh.tab.intValue)
   val freshWorkspace=PropertyWorkspaceState()
   assertNull(freshWorkspace.pending.value)
   assertNull(freshWorkspace.data.value)
   assertFalse(freshWorkspace.busy.value)
   assertEquals(event.id,sharedWorkspace.pending.value?.id)
   val advanced=PropertyAdvancedDraft(1)
   advanced.note.value="synthetic note"
   advanced.retry.value="operation" to "synthetic event"
   assertEquals("",PropertyAdvancedDraft(1).note.value)
   assertNull(PropertyAdvancedDraft(1).retry.value)
   val maintenance=TenantMaintenanceDraft()
   maintenance.title.value="synthetic report"
   maintenance.pending.value="synthetic event"
   assertEquals("",TenantMaintenanceDraft().title.value)
   assertEquals("",TenantMaintenanceDraft().pending.value)
   val b5Property=B5RootMemory()
   val b5Services=B5RootMemory()
   val listing=b5Property.page("listings")
   listing.values.value=mapOf("title" to "synthetic draft")
   listing.pendingId.value="synthetic event"
   listing.actionOp.value="n5_listing_create"
   b5Property.selected.value="listings"
   assertSame(listing,b5Property.page("listings"))
   assertTrue(b5Property.page("market").values.value.isEmpty())
   assertTrue(b5Services.page("listings").values.value.isEmpty())
   assertEquals("",b5Services.page("listings").pendingId.value)
   assertNull(B5RootMemory().page("listings").actionOp.value)
   assertEquals("",B5RootMemory().selected.value)
   assertEquals(listOf(0,7,8),livingAdvancedTabs(false,LivingSections.propertyAdvanced))
   assertEquals(listOf(1,3,4,6),livingAdvancedTabs(false,LivingSections.financeAdvanced))
  }
  val preview=rule.onNodeWithTag("living-photo-fixture")
  preview.assertIsDisplayed().performTouchInput{click()}
  rule.onNodeWithTag("living-photo-detail").assertIsDisplayed()
  rule.onNodeWithTag("living-photo-close").performClick()
  rule.onNodeWithTag("living-photo-detail").assertDoesNotExist()
  preview.performClick()
  rule.onNodeWithTag("living-photo-detail").assertIsDisplayed()
  android.os.ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("input keyevent 4")).use{it.readBytes()}
  rule.waitUntil(15000){rule.onAllNodesWithTag("living-photo-detail").fetchSemanticsNodes().isEmpty()}
  preview.assertIsDisplayed()
 }
 @Test fun livingOwnerDashboardCapture(){
  val f=fixture();val api=api(f);val v=f.getJSONObject("dashboardOwner")
  captureLivingDashboard(api,v.getString("login"),v.getString("password"),"owner")
 }
 @Test fun livingTenantDashboardCapture(){
  val f=fixture();val api=api(f);val v=f.getJSONObject("landlord")
  val landlord=api.login(v.getString("login"),v.getString("password"),false)
  val provisioned=api.tenantAction(landlord,"tenant_create",JSONObject().put("display_name","Living dashboard fixture").put("site_id",landlord.sites.first().id))
  val id=provisioned.getString("login_id");val temporary=provisioned.getString("temporary_password")
  val initial=api.login(id,temporary,true)
  val password="Living-Native!"+java.util.UUID.randomUUID()
  val changed=api.changePassword(initial,temporary,password,true)
  for(step in listOf("discovery","tour"))api.onboard(changed.access,step)
  captureLivingDashboard(api,id,password,"tenant")
 }
}
