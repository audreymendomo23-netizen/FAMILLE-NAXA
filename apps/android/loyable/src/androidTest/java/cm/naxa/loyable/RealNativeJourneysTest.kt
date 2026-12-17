package cm.naxa.loyable
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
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
 private fun pressSystemBack(){InstrumentationRegistry.getInstrumentation().sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK)}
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
   click(label)
   if(label=="Marketplace immobilière"){
    val market=f.getJSONObject("market")
    val listing=market.getString("listing")
    val authoritative=api.marketPublicDetail(listing,java.util.UUID.randomUUID().toString())
    assertEquals(listing,authoritative.getString("id"))
    assertEquals(95000L,authoritative.getLong("rent"))
    val expectedTitle=authoritative.getString("title")
    readyTag("living-explore-search")
    rule.onNodeWithTag("living-explore-search").performScrollTo().performTextReplacement(expectedTitle)
    rule.onNodeWithTag("living-explore-submit").performScrollTo().assertIsEnabled().performClick()
    val publicPhotos=api.marketPublicPhoto(listing).getJSONArray("rows")
    assertEquals(1,publicPhotos.length())
    assertEquals(market.getString("photo"),publicPhotos.getJSONObject(0).getString("id"))
    assertTrue(runCatching{api.marketPublicPhoto(listing,market.getString("unpublished"))}.isFailure)
    val previewTag="living-market-preview-"+listing
    rule.waitUntil(20000){rule.onAllNodesWithTag(previewTag,useUnmergedTree=true).fetchSemanticsNodes().size==1}
    val card=rule.onNodeWithTag("living-market-card-"+listing)
    card.performScrollTo().assertIsDisplayed().assertIsEnabled()
    // A partially visible card can still have its photo outside the scroll viewport.
    rule.onNodeWithTag(previewTag,useUnmergedTree=true).performScrollTo().assertIsDisplayed()
    card.assertIsDisplayed().performClick()
    val hero=rule.onNodeWithTag("living-market-hero-edge")
    val back=rule.onNodeWithTag("living-market-hero-back")
    rule.waitUntil(20000){rule.onAllNodesWithTag("living-market-cover").fetchSemanticsNodes().size==1}
    hero.assertIsDisplayed()
    back.assertIsDisplayed().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f))
    val frame=hero.fetchSemanticsNode().boundsInWindow
    val action=back.fetchSemanticsNode().boundsInWindow
    assertTrue("Real listing photo must enter the status bar region while the back control starts below it",frame.top<=2f&&action.top>frame.top+8f&&action.bottom<frame.bottom)
    // Match real visible title scoped to the actual detail window; never accept the list card's title.
    val title=rule.onNode(hasText(expectedTitle,substring=false) and hasAnyAncestor(hasTestTag("living-market-detail-window")),useUnmergedTree=true)
    val price=rule.onNodeWithTag("living-market-rent")
    try{title.assertIsDisplayed()}catch(e:Throwable){android.util.Log.e("LoyableQualification","MARKET_PRICE titleVisible=false");throw e}
    try{price.assertExists()}catch(e:Throwable){android.util.Log.e("LoyableQualification","MARKET_PRICE node=false");throw e}
    try{price.assertTextContains("95000 FCFA",substring=true)}catch(e:Throwable){android.util.Log.e("LoyableQualification","MARKET_PRICE expectedAmount=false");throw e}
    try{price.assertIsDisplayed()}catch(e:Throwable){android.util.Log.e("LoyableQualification","MARKET_PRICE expectedAmount=true visible=false");throw e}
    android.util.Log.e("LoyableQualification","MARKET_PRICE identity=true expectedAmount=true visible=true")
    rule.onNodeWithTag("living-market-hero-options").assertIsDisplayed().performClick()
    rule.onNodeWithText("Voir les informations").assertIsDisplayed()
    if(marketCanonicalLink(listing)!=null)rule.onNodeWithText("Partager sur WhatsApp").assertIsDisplayed()
    else rule.onNodeWithText("Partager sur WhatsApp").assertDoesNotExist()
    pressSystemBack()
    rule.waitUntil(5_000){rule.onAllNodesWithText("Voir les informations").fetchSemanticsNodes().isEmpty()}
    rule.onNodeWithText("Voir les informations").assertDoesNotExist()
    back.performClick()
    hero.assertDoesNotExist()
    card.assertIsDisplayed()
   }else{
   visible("Rechercher / actualiser");click("Rechercher / actualiser")
   rule.waitUntil(20000){rule.onAllNodesWithText("Rechercher / actualiser").fetchSemanticsNodes().isNotEmpty()&&rule.onAllNodesWithText("Aucun résultat").fetchSemanticsNodes().isNotEmpty()}
   }
   rule.onNodeWithText("Service indisponible ou accès refusé. Aucune opération n’est confirmée.").assertDoesNotExist()
  }
 }
 @Test fun publicMarketplaceFunctionalBackAndState(){ marketSearchPhotoContactAndReturn(functionalOnly=true) }
 @Test fun publicMarketplaceSearchPhotoContactAndReturn(){ marketSearchPhotoContactAndReturn(functionalOnly=false) }
 private fun marketSearchPhotoContactAndReturn(functionalOnly:Boolean){
  val f=fixture();val api=api(f);val market=f.getJSONObject("market")
  val listing=market.getString("listing")
  val extra=market.getJSONArray("extra").getString(2)
  val captured=mutableListOf<android.content.Intent>()
  val automation=InstrumentationRegistry.getInstrumentation().uiAutomation
  fun shell(command:String)=android.os.ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command))
   .bufferedReader().use{it.readText().trim()}
  val decisive=!functionalOnly&&args.getString("loyableDecisiveGesture")=="true"
  val windowScale=if(decisive)shell("settings get global window_animation_scale") else null
  val transitionScale=if(decisive)shell("settings get global transition_animation_scale") else null
  val oldScale=shell("settings get global animator_duration_scale")
  val oldBackAnimation=shell("settings get global enable_back_animation")
  val oldOverlay=shell("cmd overlay list").lineSequence().firstOrNull{
   it.trim().startsWith("[x]")&&it.contains("com.android.internal.systemui.navbar.")
  }?.substringAfter("]")?.trim()?.takeIf{it.matches(Regex("[A-Za-z0-9._]+"))}
  try{
  shell("settings put global animator_duration_scale 1")
  if(decisive){
   check(android.os.Build.VERSION.SDK_INT>=35){"Decisive gesture requires API 35+"}
   shell("settings put global window_animation_scale 1")
   shell("settings put global transition_animation_scale 1")
  }
  rule.waitUntil(10000){android.animation.ValueAnimator.areAnimatorsEnabled()}
  if(android.os.Build.VERSION.SDK_INT>=35){
   shell("cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural")
   rule.waitUntil(10000){shell("settings get secure navigation_mode")=="2"}
   shell("settings put global enable_back_animation 1")
   assertEquals("The emulator must enable back animation","1",shell("settings get global enable_back_animation"))
  }
  val hardwareNonce=args.getString("loyableHardwareGesture")?.takeUnless{functionalOnly}?.also{require(it.matches(Regex("[a-f0-9]{16}")))}
  val touchProbeArmed=java.util.concurrent.atomic.AtomicBoolean(false)
  val touchProbeDelivered=java.util.concurrent.atomic.AtomicBoolean(false)
  var decisiveRightEdge=false
  val witnessOnly=mutableStateOf(decisive)
  rule.setContent{MaterialTheme{Column(Modifier.fillMaxSize().pointerInput(Unit){
   awaitPointerEventScope{while(true){
    val event=awaitPointerEvent(PointerEventPass.Initial)
    if(touchProbeArmed.get()){
     if(event.changes.any{it.pressed})touchProbeDelivered.set(true)
     event.changes.forEach{it.consume()}
    }
   }}
  }.verticalScroll(rememberScrollState()).testTag("public-market-scroll")){
    if(witnessOnly.value)Text("Touch transport witness",Modifier.testTag("loyable-gesture-witness"))
    else B5PublicMarketplace(api,"fr"){captured.add(it)}
   }}}
  if(decisive){
   rule.onNodeWithTag("loyable-gesture-witness").assertIsDisplayed()
   val decor=rule.activity.window.decorView
   val focusUntil=android.os.SystemClock.uptimeMillis()+5000
   while(!rule.runOnIdle{decor.hasWindowFocus()}&&android.os.SystemClock.uptimeMillis()<focusUntil)
    android.os.SystemClock.sleep(30)
   assertTrue("Gesture witness activity must have window focus",rule.runOnIdle{decor.hasWindowFocus()})
   val display=rule.activity.windowManager.currentWindowMetrics.bounds
   touchProbeArmed.set(true)
   val centre=try{
    shell("input touchscreen tap ${display.centerX()} ${display.centerY()}")
    val until=android.os.SystemClock.uptimeMillis()+3000
    while(!touchProbeDelivered.get()&&android.os.SystemClock.uptimeMillis()<until)android.os.SystemClock.sleep(30)
    touchProbeDelivered.get()
   }finally{touchProbeArmed.set(false)}
   android.util.Log.e("LoyableQualification","MARKET_BACK_DECISIVE centre_delivered="+centre)
   assertTrue("Emulator input must reach the plain Compose witness before testing the Marketplace",centre)
   val progressed=java.util.concurrent.atomic.AtomicBoolean(false)
   val invoked=java.util.concurrent.atomic.AtomicBoolean(false)
   val dispatcher=rule.activity.window.onBackInvokedDispatcher
   val callback=object:android.window.OnBackAnimationCallback{
    override fun onBackProgressed(event:android.window.BackEvent){if(event.progress>0.01f)progressed.set(true)}
    override fun onBackInvoked(){invoked.set(true)}
   }
   rule.runOnIdle{dispatcher.registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_OVERLAY,callback)}
   try{
    fun witnessEdge(right:Boolean){
     val startX=if(right) display.right-5 else display.left+4
     val endX=if(right) startX-(display.width()*.58f).toInt() else startX+(display.width()*.58f).toInt()
     shell("input touchscreen swipe $startX ${display.centerY()} $endX ${display.centerY()} 480")
     val until=android.os.SystemClock.uptimeMillis()+3500
     while(!invoked.get()&&android.os.SystemClock.uptimeMillis()<until)android.os.SystemClock.sleep(30)
    }
    witnessEdge(false)
    if(!progressed.get()&&!invoked.get()){
     decisiveRightEdge=true
     witnessEdge(true)
    }
    android.util.Log.e("LoyableQualification","MARKET_BACK_DECISIVE edge="+if(decisiveRightEdge)"right" else "left")
    android.util.Log.e("LoyableQualification","MARKET_BACK_DECISIVE system_progress="+progressed.get()+" system_commit="+invoked.get())
    assertTrue("Android system edge gesture must progress and commit on the plain witness",progressed.get()&&invoked.get())
   }finally{rule.runOnIdle{dispatcher.unregisterOnBackInvokedCallback(callback)}}
   rule.runOnIdle{witnessOnly.value=false}
  }
  readyTag("living-explore-search")
  rule.onNodeWithTag("living-explore-search").performTextReplacement("zz_no_public_listing_zz")
  rule.onNodeWithTag("living-explore-submit").performClick()
  visible("Aucun résultat")
  rule.onNodeWithTag("living-explore-search").performTextReplacement("Maison témoin LOYABLE")
  rule.onNodeWithTag("living-explore-submit").performClick()
  readyTag("living-market-card-"+listing)
  rule.onNodeWithTag("living-explore-filters").performClick()
  fill("b5-field-city","Douala")
  fill("b5-field-max_rent","95000")
  click("Appliquer les filtres")
  readyTag("living-market-card-"+listing)
  rule.onNodeWithTag("living-market-card-"+extra).assertDoesNotExist()
  rule.onNodeWithTag("b5-field-max_rent").assertDoesNotExist()
  rule.onNodeWithTag("living-explore-filters").performScrollTo().assertIsEnabled().performClick()
  fill("b5-field-max_rent","100000")
  click("Appliquer les filtres")
  readyTag("living-market-card-"+extra)
  rule.onNodeWithTag("b5-field-max_rent").assertDoesNotExist()
  val preview="living-market-preview-"+extra
  rule.waitUntil(30000){rule.onAllNodesWithTag(preview,useUnmergedTree=true).fetchSemanticsNodes().isNotEmpty()}
  val card=rule.onNodeWithTag("living-market-card-"+extra)
  card.performScrollTo().assertIsDisplayed()
  val origin=rule.onNodeWithTag(preview,useUnmergedTree=true).performScrollTo().assertIsDisplayed().fetchSemanticsNode().boundsInWindow
  val scroll=rule.onNodeWithTag("public-market-scroll")
  val before=scroll.fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange].value()
  val frames=mutableListOf<androidx.compose.ui.geometry.Rect>()
  val movingPhoto=rule.onAllNodesWithTag("living-market-photo-transition",useUnmergedTree=true)
  try{
   rule.mainClock.autoAdvance=false
   card.performClick()
   rule.waitUntil(20000){
    rule.mainClock.advanceTimeByFrame()
    movingPhoto.fetchSemanticsNodes().size==1
   }
   repeat(24){
    movingPhoto.fetchSemanticsNodes().singleOrNull()?.boundsInWindow?.let{frames.add(it)}
    rule.mainClock.advanceTimeByFrame()
   }
  }finally{rule.mainClock.autoAdvance=true}
  readyTag("living-market-hero-back")
  val heroSize=rule.onNodeWithTag("living-market-hero-edge").fetchSemanticsNode().boundsInWindow
  assertTrue("Cover motion must be observed across at least six distinct bounds",frames.distinct().size>=6)
  assertTrue("Cover must start near the dimensions of the original listing photo",
   kotlin.math.abs(frames.first().width-origin.width)<=12f&&kotlin.math.abs(frames.first().height-origin.height)<=12f)
  assertTrue("Cover must expand in area during the actual Compose transition",
   frames.last().width*frames.last().height>frames.first().width*frames.first().height)
  assertTrue("Cover must reach the hero dimensions",
   kotlin.math.abs(frames.last().width-heroSize.width)<=12f&&kotlin.math.abs(frames.last().height-heroSize.height)<=12f)
  frames.forEachIndexed{i,b->android.util.Log.e("LoyableQualification","MARKET_MOTION frame=$i width=${b.width.toInt()} height=${b.height.toInt()}")}
  rule.onNodeWithTag("living-market-cover").assertIsDisplayed()
  rule.onNodeWithTag("living-market-rent").assertTextContains("95003 FCFA",substring=true)
  rule.onNodeWithTag("living-market-call").assertIsDisplayed().performClick()
  rule.onNodeWithTag("living-market-whatsapp").assertIsDisplayed().performClick()
  rule.onNodeWithTag("living-market-visit").assertIsDisplayed().performClick()
  rule.runOnIdle{
   assertEquals(3,captured.size)
   assertEquals(android.content.Intent.ACTION_DIAL,captured[0].action)
   assertEquals("+237699000001",captured[0].data?.schemeSpecificPart)
   assertEquals("wa.me",captured[1].data?.host)
   assertEquals("/237699000002",captured[2].data?.path)
   assertTrue(captured[2].data?.getQueryParameter("text").orEmpty().contains("visiter ce bien"))
  }
  rule.onNodeWithTag("living-market-hero-back").performScrollTo().performClick()
  card.assertIsDisplayed()
  assertEquals(before,scroll.fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange].value(),1f)
  if(functionalOnly){
   android.util.Log.e("LoyableQualification","MARKET_BUTTON_RETURN_STATE_PASS_SYSTEM_GESTURE_NOT_TESTED")
   return
  }
  fun systemEdgeSwipe(){
   val b=rule.activity.windowManager.currentWindowMetrics.bounds
   val y=b.top+(b.height()*.43f).toInt()
   val end=b.left+(b.width()*.58f).toInt()
   shell("input touchscreen swipe ${b.left+1} $y $end $y 240")
  }
  if(android.os.Build.VERSION.SDK_INT>=35&&!decisive){
   if(hardwareNonce!=null){
    touchProbeArmed.set(true)
    try{
     android.util.Log.e("LoyableQualification","MARKET_BACK_HW nonce=$hardwareNonce round=probe phase=start")
     // Keep the probe armed through both down and up, then require the unchanged real edge gesture separately.
     android.os.SystemClock.sleep(2000)
     android.util.Log.e("LoyableQualification","MARKET_BACK_KERNEL centre_delivered="+touchProbeDelivered.get())
    }finally{touchProbeArmed.set(false)}
   }
   // Control the OS pipeline on the same activity without the listing dialog.
   val controlProgress=java.util.concurrent.atomic.AtomicBoolean(false)
   val controlInvoke=java.util.concurrent.atomic.AtomicBoolean(false)
   val controlWindow=rule.activity.window
   val control=object:android.window.OnBackAnimationCallback{
    override fun onBackProgressed(event:android.window.BackEvent){if(event.progress>0.01f)controlProgress.set(true)}
    override fun onBackInvoked(){controlInvoke.set(true)}
   }
   rule.runOnIdle{controlWindow.onBackInvokedDispatcher.registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_OVERLAY,control)}
   try{
    systemEdgeSwipe()
    val deadline=android.os.SystemClock.uptimeMillis()+3000
    while(!controlInvoke.get()&&android.os.SystemClock.uptimeMillis()<deadline)android.os.SystemClock.sleep(30)
    android.util.Log.e("LoyableQualification","MARKET_BACK_CONTROL shellSwipe=true progress="+controlProgress.get()+" commit="+controlInvoke.get())
   }finally{rule.runOnIdle{controlWindow.onBackInvokedDispatcher.unregisterOnBackInvokedCallback(control)}}
   card.assertIsDisplayed()
  }
  card.performClick()
  readyTag("living-market-hero-back")
  if(android.os.Build.VERSION.SDK_INT>=35){
   rule.waitUntil(6000){movingPhoto.fetchSemanticsNodes().isEmpty()}
   val inFlight=rule.onAllNodesWithTag("living-market-back-in-flight",useUnmergedTree=true)
   fun edgeBack(finish:Int){
    if(hardwareNonce!=null){
     val round=if(finish==android.view.MotionEvent.ACTION_CANCEL)"cancel" else "commit"
     rule.onNodeWithTag("living-market-hero-back").assertIsDisplayed()
     android.util.Log.e("LoyableQualification","MARKET_BACK_HW nonce=$hardwareNonce round=$round phase=start")
     try{
      rule.waitUntil(6500){inFlight.fetchSemanticsNodes().size==1}
      android.util.Log.e("LoyableQualification","MARKET_BACK_CALLBACK progress=true source=emulator-hardware")
     }finally{
      android.util.Log.e("LoyableQualification","MARKET_BACK_HW nonce=$hardwareNonce round=$round phase=finish")
     }
     return
    }
    val bounds=rule.activity.windowManager.currentWindowMetrics.bounds
    val fromRight=decisive&&decisiveRightEdge
    val startX=if(fromRight)bounds.right-5f else bounds.left+(if(decisive)4f else 1f)
    val touchY=bounds.top+bounds.height()*.43f
    val d=bounds.width()*.58f*(if(fromRight)-1f else 1f)
    rule.onNodeWithTag("living-market-hero-back").assertIsDisplayed()
    val start=android.os.SystemClock.uptimeMillis()
    fun inject(action:Int,fraction:Float){
     val pointer=android.view.MotionEvent.PointerProperties().apply{id=0;toolType=android.view.MotionEvent.TOOL_TYPE_FINGER}
     val coordinates=android.view.MotionEvent.PointerCoords().apply{x=startX+d*fraction;y=touchY;pressure=1f;size=1f}
     val event=android.view.MotionEvent.obtain(start,android.os.SystemClock.uptimeMillis(),action,1,
      arrayOf(pointer),arrayOf(coordinates),0,0,1f,1f,0,0,android.view.InputDevice.SOURCE_TOUCHSCREEN,0)
     try{assertTrue("System edge touch must be injected",automation.injectInputEvent(event,true))}
     finally{event.recycle()}
    }
    inject(android.view.MotionEvent.ACTION_DOWN,0f)
    try{
      if(decisive)android.os.SystemClock.sleep(35)
     for(k in 1..16){
      android.os.SystemClock.sleep(20)
      inject(android.view.MotionEvent.ACTION_MOVE,k/16f)
     }
     rule.waitUntil(3000){inFlight.fetchSemanticsNodes().size==1}
     android.util.Log.e("LoyableQualification","MARKET_BACK_CALLBACK progress=true")
    }catch(e:Throwable){
     android.util.Log.e("LoyableQualification","MARKET_BACK_ENV nav="+shell("settings get secure navigation_mode")+
      " animation="+shell("settings get global enable_back_animation")+" size="+bounds.width()+"x"+bounds.height())
     runCatching {
      val sysUi=shell("dumpsys activity service com.android.systemui/.SystemUIService EdgeBackGestureHandler")
      fun state(key:String)=Regex("\\b"+key+"=(true|false)\\b").find(sysUi)?.groupValues?.get(1)?:"unknown"
      val edge=sysUi.lineSequence().lastOrNull{it.contains("Gesture [")}
      val allowed=edge?.let{Regex("\\balw=(true|false)\\b",RegexOption.IGNORE_CASE).find(it)?.groupValues?.get(1)}?:"unknown"
      val focus=shell("dumpsys window windows | grep mCurrentFocus")
      android.util.Log.e("LoyableQualification","MARKET_BACK_INPUT attached="+state("mIsAttached")+
       " enabled="+state("mIsEnabled")+" systemAllowed="+state("mIsBackGestureAllowed")+
       " edgeAllowed="+allowed+" loyableFocused="+focus.contains("cm.naxa.loyable"))
     }.onFailure{android.util.Log.e("LoyableQualification","MARKET_BACK_INPUT diagnostic=unavailable")}
     throw e
    }finally{inject(finish,1f)}
   }
   try{edgeBack(android.view.MotionEvent.ACTION_CANCEL)}
   catch(failure:Throwable){
    if(hardwareNonce!=null)throw failure
    // Alternate input path is diagnostic only. It must not make the test pass.
    val committed=runCatching{
     systemEdgeSwipe()
     rule.waitUntil(3000){rule.onAllNodesWithTag("living-market-hero-back").fetchSemanticsNodes().isEmpty()}
     card.assertIsDisplayed()
    }.isSuccess
    android.util.Log.e("LoyableQualification","MARKET_BACK_DETAIL_CONTROL shellCommit="+committed)
    throw failure
   }
   rule.waitUntil(5000){movingPhoto.fetchSemanticsNodes().isEmpty()&&rule.onAllNodesWithTag("living-market-back-in-flight",useUnmergedTree=true).fetchSemanticsNodes().isEmpty()}
   rule.onNodeWithTag("living-market-hero-back").assertIsDisplayed()
   rule.onNodeWithTag("living-market-rent").assertTextContains("95003 FCFA",substring=true)
   edgeBack(android.view.MotionEvent.ACTION_UP)
   rule.waitUntil(5000){rule.onAllNodesWithTag("living-market-hero-back").fetchSemanticsNodes().isEmpty()}
   android.util.Log.e("LoyableQualification","MARKET_PREDICTIVE_BACK progress=true cancel=retained commit=closed")
  }else shell("input keyevent 4")
  card.assertIsDisplayed()
  assertEquals(before,scroll.fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange].value(),1f)
  assertTrue(runCatching{api.marketPublicPhoto(listing,market.getString("unpublished"))}.isFailure)
  }finally{
   if(oldScale=="null")shell("settings delete global animator_duration_scale") else shell("settings put global animator_duration_scale "+oldScale)
   windowScale?.let{if(it=="null")shell("settings delete global window_animation_scale") else shell("settings put global window_animation_scale "+it)}
   transitionScale?.let{if(it=="null")shell("settings delete global transition_animation_scale") else shell("settings put global transition_animation_scale "+it)}
   if(android.os.Build.VERSION.SDK_INT>=35){
    if(oldBackAnimation=="null")shell("settings delete global enable_back_animation") else shell("settings put global enable_back_animation "+oldBackAnimation)
    if(oldOverlay!=null)shell("cmd overlay enable-exclusive --category "+oldOverlay)
   }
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
  fun phase(value:String){android.util.Log.e("LoyableQualification","CENTRAL_TOTP_PHASE "+value)}
  phase("fixture")
  val f=fixture();val api=api(f);val op=f.getJSONObject("operator");val landlord=f.getJSONObject("recovery")
  phase("operator-login")
  val initial=api.login(op.getString("login"),op.getString("password"),true)
  rule.setContent{MaterialTheme{var s by remember{mutableStateOf(initial)};Column(Modifier.verticalScroll(rememberScrollState())){SupportAccounts(api,s,"fr"){s=it}}}}
  phase("gate")
  rule.onNodeWithText("Créer le compte bailleur").assertDoesNotExist()
  phase("setup")
  click("Configurer ou vérifier");val seed=text("central-totp-seed");fill("central-totp-code",totp(seed));click("Vérifier")
  phase("provision")
  visible("Créer le compte bailleur");fill("central-org","Android fixture organization");fill("central-name","Android fixture owner");fill("central-note","Identity checked by fixture only");click("Créer le compte bailleur")
  phase("issued-account")
  rule.waitUntil(20000){rule.onAllNodesWithTag("central-login").fetchSemanticsNodes().isNotEmpty()||rule.onAllNodesWithText("Impossible de traiter la demande.").fetchSemanticsNodes().isNotEmpty()};rule.onNodeWithText("Impossible de traiter la demande.").assertDoesNotExist();val id=text("central-login");val pw=text("central-password");val newOwner=api.login(id,pw,false);assertTrue(newOwner.role=="owner"&&newOwner.mustChange&&newOwner.org!=initial.org)
  click("Masquer définitivement")
  phase("referral")
  fill("central-referral-review-id",id);click("Consulter le bailleur")
  assertTrue(text("central-referral-review-result").contains("none"))
  try{api.referralReview(newOwner,id);fail("Owner must not inspect referral review")}catch(_:IllegalArgumentException){}
  phase("open-recovery")
  api.recovery(landlord.getString("login"),"Native recovery fixture")
  phase("reset")
  click("Afficher les demandes");click("Native recovery fixture — "+landlord.getString("login"));fill("central-recovery-note","Native identity checked fixture");click("Réinitialiser le compte")
  phase("reset-login")
  val resetId=text("central-login");val resetPw=text("central-password");assertTrue(resetId==landlord.getString("login"));assertTrue(api.login(resetId,resetPw,false).mustChange)
  click("Masquer définitivement")
  phase("complete")
 }
 @Test fun billingRealOwnerInteractions(){
  val f=fixture();val offline=java.util.concurrent.atomic.AtomicBoolean(false);val api=api(f){offline.get()};val landlord=f.getJSONObject("billing");val s=try{api.login(landlord.getString("login"),landlord.getString("password"),true)}catch(e:AuthFailure){throw AssertionError("Billing fixture login HTTP "+e.status,e)}
  rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){BillingPanel(api,s,"fr")}}}
  visible("Mon abonnement");visible("Choisissez votre formule")
  rule.onNodeWithTag("billing-offers").assertIsDisplayed()
  captureLivingPng("subscription-offers.png")
  rule.onNodeWithTag("billing-tariff-details-content").assertDoesNotExist()
  val tariffDetails=rule.onNodeWithTag("billing-tariff-details")
  tariffDetails.performScrollTo().performClick()
  rule.onNodeWithTag("billing-tariff-details-content").assertExists()
  tariffDetails.performClick()
  rule.onNodeWithTag("billing-tariff-details-content").assertDoesNotExist()
  click("Consulter mon abonnement");visible("Chambres en gestion : 1")
  visible("Durée");visible("Moyen de paiement");visible("Orange Money");visible("MTN MoMo");visible("Montant à payer")
  rule.onNodeWithTag("billing-payment-options").performScrollTo().assertIsDisplayed()
  rule.onNodeWithTag("billing-payable").performScrollTo().assertIsDisplayed()
  captureLivingPng("subscription-payment.png")
  click("Préparer le renouvellement");visible("Aucun paiement n’a été confirmé.")
  rule.onNodeWithTag("billing-pending-verification").assertExists()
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
 @Test fun propertyRealOwnerJourney(){
  val f=fixture();val declarationOffline=java.util.concurrent.atomic.AtomicBoolean(false)
  val failSecond=java.util.concurrent.atomic.AtomicInteger(0)
  val api=api(f){declarationOffline.get()||(failSecond.get()>0&&failSecond.decrementAndGet()==0)}
  val p=f.getJSONObject("property");val s=api.login(p.getString("login"),p.getString("password"),true)
  val declarationTenant=mutableStateOf<NativeSession?>(null)
  val receiptPreview=mutableStateOf<JSONObject?>(null)
  val tenantOverview=mutableStateOf(false)
  val tenantHousing=mutableStateOf(false)
  val tenantMaintenance=mutableStateOf(false)
  val landlordMaintenance=mutableStateOf(false)
  val ownerHomeCard=mutableStateOf(false)
  val ownerBilan=mutableStateOf(false)
  rule.setContent{
   MaterialTheme{
    val renter=declarationTenant.value
    val preview=receiptPreview.value
    key(renter!=null,preview?.optString("lookup_id"),tenantOverview.value,tenantHousing.value,tenantMaintenance.value,landlordMaintenance.value,ownerHomeCard.value,ownerBilan.value){
     Column(Modifier.verticalScroll(rememberScrollState())){
      if(ownerBilan.value)OwnerInsightPanel(api,s,"fr")
      else if(ownerHomeCard.value)OwnerHomeHoldings(api,s,"fr",remember{PropertyWorkspaceState()},true,{},{})
      else if(landlordMaintenance.value)B5Pages(api,s,"fr",setOf("maintenance"))
      else if(renter==null){PropertyWorkspace(api,s,"fr");PropertyAdvanced(api,s,"fr")}
      else if(tenantMaintenance.value)TenantDossiers(api,renter,"fr",showSummary=false)
      else if(tenantHousing.value)TenantDossiers(api,renter,"fr",showMaintenance=false)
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
  fun first(key:String)=api.property(s,"list").getJSONArray(key).getJSONObject(0).getString("id")
  click("Actualiser le patrimoine");readyTag("owner-property-create-toggle")
  rule.onNodeWithTag("owner-property-empty").assertExists()
  rule.onNodeWithTag("owner-property-create-toggle").performScrollTo().performClick()
  chooseFrom("owner-property-site",p.getString("site"))
  fill("property-field-7","Studio Android");click("Ajouter le logement")
  visible("Studio Android")
  val unit=first("units")
  rule.onNodeWithTag("owner-property-unit-"+unit).assertExists()
  fill("owner-property-search","zz_aucun_bien_fixture_zz")
  rule.onNodeWithTag("owner-property-unit-"+unit).assertDoesNotExist()
  rule.onNodeWithTag("owner-property-visible-count").assertTextContains("0 / 1",substring=true)
  rule.onNodeWithTag("owner-property-clear-filters").performScrollTo().assertIsDisplayed().performClick()
  rule.onNodeWithTag("owner-property-unit-"+unit).assertExists()

  click("Baux");rule.onNodeWithTag("owner-lease-submit").assertIsNotEnabled();chooseFrom("owner-lease-unit",unit);chooseFrom("owner-lease-tenant",p.getString("membership"));fill("property-field-11","2026-12-01");fill("property-field-12","2027-11-30");fill("property-field-13","50000");click("Créer le bail");visible("Enregistré")
  val lease=first("leases");click("Loyers");chooseFrom("owner-due-lease",lease);fill("property-field-16","2026-12-05");click("Créer l’échéance");visible("Enregistré")
  val due=first("dues");click("Encaissements")
  rule.onNodeWithTag("owner-collection-history-empty").assertExists()
  selectCollection(due)
  rule.onNodeWithTag("owner-collection-balance").performScrollTo().assertIsDisplayed()
  visible(loyableHomeMoney(50000L,"fr"))
  fill("property-field-19","20000");fill("property-field-20","ANDROID-RENT-01")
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
  assertEquals(30000L,api.property(s,"list").getJSONArray("dues").getJSONObject(0).getLong("balance"))
  val lookup=api.property(s,"list").getJSONArray("payments").getJSONObject(0).getString("lookup_id")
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
  rule.onNodeWithTag("owner-property-unit-"+unit).performScrollTo().assertIsDisplayed().performClick()
  rule.onNodeWithTag("owner-property-story-title").assertIsDisplayed().assertTextEquals("Studio Android rénové")
  readyTag("owner-property-story-photo")
  rule.onNodeWithTag("owner-property-story-photo").assertIsDisplayed()
  rule.onNodeWithTag("owner-property-story-back").assertIsDisplayed().performClick()
  rule.onNodeWithTag("owner-property-story").assertDoesNotExist()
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
  rule.onNodeWithTag("rent-declaration-balance").performScrollTo().assertIsDisplayed()
  visible(loyableHomeMoney(payable.getLong("balance"),"fr"))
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
  fun submittedDeclarations():List<JSONObject>{
   val items=api.property(ts,"bulk_list").getJSONArray("declarations")
   return (0 until items.length()).map{items.getJSONObject(it)}.filter{it.getString("reference")=="NATIVE-DECL-FILLED"}
  }
  declarationOffline.set(true)
  rule.onNodeWithTag("rent-declaration-submit").performScrollTo().performClick()
  visible("Envoi non vérifié. Réessaie avec les mêmes informations.")
  assertEquals("NATIVE-DECL-FILLED",rule.onNodeWithTag("advanced-ref").fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
  assertEquals("1000",rule.onNodeWithTag("advanced-amount").fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
  declarationOffline.set(false)
  assertTrue(submittedDeclarations().isEmpty())
  // Let the write reach the server, then fail only the immediately following list refresh.
  failSecond.set(2)
  rule.onNodeWithTag("rent-declaration-submit").assertIsEnabled().performScrollTo().performClick()
  visible("Déclaration enregistrée. Paiement non confirmé. Actualise pour la voir dans la liste.")
  rule.onNodeWithTag("rent-declaration-submit").assertIsNotEnabled()
  val submitted=submittedDeclarations().single()
  assertEquals("pending",submitted.getString("state"));assertEquals(1000L,submitted.getLong("amount"))
  rule.onNodeWithTag("rent-declaration-refresh-after-send").performScrollTo().assertIsEnabled().performClick()
  visible("Déclaration enregistrée. Paiement non confirmé.")
  visible("NATIVE-DECL-FILLED")
  visible("Historique des déclarations")
  assertEquals(submitted.getString("id"),submittedDeclarations().single().getString("id"))

  val tenantReceipt=tenantHistory.let{items->(0 until items.length()).map{items.getJSONObject(it)}
   .first{it.getString("lookup_id")==q.getString("lookup_id")}}
  rule.runOnIdle{receiptPreview.value=tenantReceipt}
  rule.onNodeWithTag("living-receipt-story-open").assertIsDisplayed().performClick()
  rule.onNodeWithTag("living-receipt-story-identity").assertIsDisplayed()
  readyTag("receipt-detail-download-pdf")
  rule.onNodeWithTag("receipt-detail-download-pdf").assertIsDisplayed().assertHasClickAction()
  rule.onNodeWithTag("receipt-detail-share-pdf").assertIsDisplayed().assertHasClickAction()
  rule.onNodeWithText("Télécharger la quittance (PNG)").assertDoesNotExist()
  // The protected document window is not captured; verify the real layout and actions instead.
  val receiptDock=rule.onNodeWithTag("receipt-detail-dock").assertIsDisplayed()
  val receiptScroll=rule.onNodeWithTag("receipt-detail-scroll").assertIsDisplayed()
  rule.onNodeWithTag("receipt-detail-number",useUnmergedTree=true).performScrollTo().assertIsDisplayed().assertTextEquals(discharge.getString("number"))
  val readReceipt=rule.onNodeWithTag("receipt-readable-toggle")
  readReceipt.performScrollTo().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f)).assertHasClickAction().performClick()
  val insideReceiptText=hasAnyAncestor(hasTestTag("receipt-readable-text"))
  rule.onNode(hasText(discharge.getString("number")) and insideReceiptText,useUnmergedTree=true).assertExists()
  rule.onNode(hasText(discharge.getString("period")) and insideReceiptText,useUnmergedTree=true).assertExists()
  rule.onNode(hasText(loyableHomeMoney(discharge.getLong("remaining"),"fr")) and insideReceiptText,useUnmergedTree=true).assertExists()
  readReceipt.performScrollTo().performClick()
  rule.onNodeWithTag("receipt-readable-text").assertDoesNotExist()
  rule.onNodeWithTag("receipt-export-status").assertDoesNotExist()
  val before=receiptDock.fetchSemanticsNode().boundsInWindow
  assertTrue(before.top>=receiptScroll.fetchSemanticsNode().boundsInWindow.bottom-1f)
  receiptScroll.performTouchInput{swipeUp()}
  assertEquals(before,receiptDock.fetchSemanticsNode().boundsInWindow)
  rule.onNodeWithTag("receipt-detail-download-pdf").assertIsDisplayed().assertHasClickAction()
  rule.onNodeWithTag("receipt-detail-share-pdf").assertIsDisplayed().assertHasClickAction()
  rule.onNodeWithTag("receipt-detail-image-options").performScrollTo().performClick()
  rule.onNodeWithText("Télécharger la quittance (PNG)").assertHasClickAction()
  rule.onNodeWithTag("living-receipt-story-close").assertIsDisplayed().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f)).performClick()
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
  rule.runOnIdle{tenantHousing.value=true}
  val currentHome=hasTestTag("tenant-housing-property") and hasText("Studio Android rénové") and hasText("Bail actif")
  rule.waitUntil(20000){rule.onAllNodes(currentHome).fetchSemanticsNodes().size==1}
  val leaseDateFormat=java.time.format.DateTimeFormatter.ofLocalizedDate(java.time.format.FormatStyle.MEDIUM).withLocale(java.util.Locale.FRENCH)
  val leasePeriod=java.time.LocalDate.parse("2026-12-01").format(leaseDateFormat)+" – "+java.time.LocalDate.parse("2027-11-30").format(leaseDateFormat)
  rule.onNode(currentHome and hasText(leasePeriod) and hasText("Voir les détails du bail"))
   .assertIsDisplayed().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f)).assertHasClickAction().performClick()
  rule.onNodeWithTag("tenant-property-detail-title").assertIsDisplayed().assertTextEquals("Studio Android rénové")
  rule.onNodeWithText(loyableHomeMoney(50000,"fr")).assertIsDisplayed()
  val inHousing=hasAnyAncestor(hasTestTag("tenant-property-detail"))
  rule.onNodeWithTag("tenant-property-lease-overview").assertIsDisplayed()
  rule.onNodeWithTag("tenant-property-landlord").assertExists()
  rule.onNode(hasText(leasePeriod) and inHousing,useUnmergedTree=true).assertIsDisplayed()
  rule.onNode(hasText("Bail actif") and inHousing,useUnmergedTree=true).assertIsDisplayed()
  rule.onNodeWithTag("tenant-property-detail-back").assertIsDisplayed().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f)).performClick()
  rule.onNodeWithTag("tenant-property-detail").assertDoesNotExist()
  rule.onNode(currentHome).assertIsDisplayed()

  // Services uses this same tenant component against the isolated HTTPS fixture.
  rule.runOnIdle{tenantMaintenance.value=true}
  readyTag("n5-lease-"+lease)
  rule.onNodeWithTag("n5-lease-"+lease).performScrollTo().assertHasClickAction().performClick()
  visible("Aucun signalement pour le moment")
  rule.onNodeWithTag("tenant-report-form").assertDoesNotExist()
  rule.onNodeWithTag("tenant-report-open").performScrollTo().assertIsDisplayed().performClick()
  rule.waitUntil(5000){rule.onAllNodesWithTag("tenant-report-form",useUnmergedTree=true).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag("tenant-report-form",useUnmergedTree=true).assertIsDisplayed()
  rule.onNodeWithTag("n5-send").assertIsNotEnabled()
  val reportTitle="Fuite test native"
  val reportDescription="Fuite observée sous l’évier du logement test."
  fill("n5-title",reportTitle)
  fill("n5-description","Court")
  rule.onNodeWithTag("n5-send").assertIsNotEnabled()
  fill("n5-description",reportDescription)
  rule.onNodeWithTag("n5-send").performScrollTo()
   .assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f)).assertIsEnabled().performClick()
  visible("Signalement envoyé")
  rule.onNodeWithTag("tenant-report-form",useUnmergedTree=true).assertDoesNotExist()
  visible(reportTitle)
  rule.onNodeWithText("Aucun signalement pour le moment").assertDoesNotExist()
  val reportRows=api.property(ts,"n5_maintenance_list",JSONObject().put("lease_id",lease)).getJSONArray("rows")
  val savedReport=(0 until reportRows.length()).map{reportRows.getJSONObject(it)}.single{it.getString("title")==reportTitle}
  assertEquals(reportDescription,savedReport.getString("description"))
  when(val serverState=savedReport.getString("state")){
   "received"->{
    rule.onNodeWithText("Reçu",substring=false).assertExists()
    rule.onNode(hasText("Étape 1 sur 6") and hasAnyAncestor(hasTestTag("living-maintenance-progress")),useUnmergedTree=true).assertExists()
   }
   "awaiting_landlord_reactivation"->{
    rule.onNodeWithText("En attente de réactivation du bailleur").assertExists()
    rule.onNodeWithTag("living-maintenance-progress").assertDoesNotExist()
   }
   else->throw AssertionError("Unexpected initial status: "+serverState)
  }
  // Owner triages the exact report sent by the tenant in the isolated HTTPS fixture.
  rule.runOnIdle{landlordMaintenance.value=true}
  rule.onNodeWithTag("living-service-maintenance").assertHasClickAction().performClick()
  click("Rechercher / actualiser")
  visible("Signalement: "+reportTitle)
  val triageOperation="n5_maintenance_triage"
  rule.onNodeWithTag("b5-open-action-"+triageOperation+"-"+savedReport.getString("id"))
   .performScrollTo().assertIsDisplayed().assertHasClickAction().performTouchInput{click()}
  android.util.Log.e("LoyableQualification","OWNER_TRIAGE_PHASE opener-tapped")
  val triageDialogTag="b5-action-dialog-"+triageOperation
  rule.waitUntil(5_000){rule.onAllNodesWithTag(triageDialogTag,useUnmergedTree=true).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag(triageDialogTag,useUnmergedTree=true).assertIsDisplayed()
  android.util.Log.e("LoyableQualification","OWNER_TRIAGE_PHASE dialog-displayed")
  val submitTriage=rule.onNodeWithTag("b5-submit-action-"+triageOperation)
  submitTriage.assertIsDisplayed().assertIsNotEnabled()
  rule.onNodeWithTag("b5-choice-priority-normal").performScrollTo().assertHasClickAction().performClick()
  fill("b5-field-note","Triage bailleur dans la fixture Android.")
  submitTriage.assertIsNotEnabled()
  rule.onNodeWithTag("b5-confirm-action-"+triageOperation).assertIsDisplayed().assertIsOff().performClick().assertIsOn()
  submitTriage.assertIsDisplayed().assertIsEnabled().performClick()
  visible("État: qualified")
  val inbox=api.b5Page(s,"n5_maintenance_inbox",JSONObject()).getJSONArray("rows")
  val triaged=(0 until inbox.length()).map{inbox.getJSONObject(it)}.single{it.getString("id")==savedReport.getString("id")}
  assertEquals("qualified",triaged.getString("state"))
  assertEquals("normal",triaged.getString("priority"))
  // Reload the tenant timeline from the same server record.
  rule.runOnIdle{landlordMaintenance.value=false}
  readyTag("n5-lease-"+lease)
  rule.onNodeWithTag("n5-lease-"+lease).performScrollTo().performClick()
  visible("Qualifié")
  rule.onNode(hasText("Étape 2 sur 6") and hasAnyAncestor(hasTestTag("living-maintenance-progress")),useUnmergedTree=true).assertExists()
  rule.onNodeWithText("Étape 1 sur 6").assertDoesNotExist()
  rule.runOnIdle{ownerHomeCard.value=true}
  readyTag("owner-home-property-card")
  rule.onNodeWithTag("owner-home-property-card").assertIsDisplayed().performClick()
  rule.onNodeWithTag("owner-property-story-title").assertIsDisplayed().assertTextEquals("Studio Android rénové")
  rule.onNodeWithTag("owner-property-story-back").performClick()
  rule.onNodeWithTag("owner-home-property-card").assertIsDisplayed()

  rule.runOnIdle{ownerBilan.value=true}
  readyTag("owner-insights-site-picker")
  rule.onNodeWithTag("owner-insights-site-picker").assertIsDisplayed().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f)).performClick()
  rule.onNodeWithText("Native empty site").assertIsDisplayed().performClick()
  rule.onNode(SemanticsMatcher.keyIsDefined(androidx.compose.ui.semantics.SemanticsActions.SetText)).performTextReplacement("2026-12")
  click("Analyser")
  visible("Aucun logement dans ce périmètre.")
  rule.onNodeWithTag("owner-insights-summary").assertExists()
  rule.onNodeWithText("Aucune échéance enregistrée.").assertExists()
  rule.onNodeWithText("Occupation aujourd’hui").assertDoesNotExist()
  rule.onNodeWithText("Loyers imputés sur la période").assertDoesNotExist()
  val qt=ReceiptRender.compose(rule.activity,discharge);try{val qPixels=IntArray(255*255);qt.getPixels(qPixels,0,255,705,1120,255,255);assertEquals(ReceiptRender.link(discharge),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(255,255,qPixels)))).text)}finally{qt.recycle()}
 }
 @Test fun supportNativeTicketLifecycle(){
  val f=fixture();val p=f.getJSONObject("property")
  val offline=java.util.concurrent.atomic.AtomicBoolean(false)
  val api=api(f){offline.get()}
  val tenant=api.login(p.getString("tenantLogin"),p.getString("tenantPassword"),false)
  assertEquals("tenant",tenant.role)
  val subject="Assistance Android "+java.util.UUID.randomUUID().toString().take(8)
  val first="Message initial synthétique de qualification."
  val reply="Complément synthétique depuis Android."
  offline.set(true)
  rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){
   LoyableTransverse(api,tenant,"fr",setOf("support"),showLocaleSetting=false,directTab="support")
  }}}
  visible("Impossible de charger les demandes")
  rule.onNodeWithTag("living-support-empty").assertDoesNotExist()
  offline.set(false)
  readyTag("living-support-refresh")
  rule.onNodeWithTag("living-support-refresh").performScrollTo().performClick()
  visible("Aucune demande pour le moment")
  rule.onNodeWithText("Créer une demande").assertIsNotEnabled()
  rule.onNodeWithTag("living-support-category").performScrollTo().performClick()
  rule.onNodeWithText("Technique").assertIsDisplayed().performClick()
  rule.onNodeWithTag("living-support-category").assertTextContains("Catégorie : Technique")
  fill("living-support-subject",subject)
  fill("living-support-message",first)
  offline.set(true)
  click("Créer une demande")
  visible("Opération indisponible ou refusée")
  rule.onNodeWithTag("living-support-created").assertDoesNotExist()
  assertEquals(subject,rule.onNodeWithTag("living-support-subject").fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
  assertEquals(first,rule.onNodeWithTag("living-support-message").fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
  offline.set(false)
  click("Créer une demande")
  visible("Demande créée");visible(first)
  visible("En attente de confirmation NAXA")
  rule.onNodeWithText("Reçu par NAXA").assertDoesNotExist()
  val rows=api.transverse(tenant,"n6_support_list").getJSONArray("rows")
  val matches=(0 until rows.length()).map{rows.getJSONObject(it)}.filter{it.getString("subject")==subject}
  assertEquals(1,matches.size)
  val ticket=matches.single();assertEquals("technical",ticket.getString("category"))
  assertEquals("open",ticket.getString("state"));assertTrue(ticket.isNull("central_ref"))
  fill("living-support-reply",reply);click("Envoyer");visible(reply)
  click("Retour aux demandes")
  rule.onNodeWithTag("living-support-reply").assertDoesNotExist()
  click(subject+" · open")
  visible(first);visible(reply)
  val messages=api.transverse(tenant,"n6_support_messages",JSONObject().put("ticket_id",ticket.getString("id"))).getJSONArray("rows")
  val body=(0 until messages.length()).map{messages.getJSONObject(it)}
  assertEquals(listOf(first,reply),body.map{it.getString("body")})
  assertTrue(body.none{it.getBoolean("internal")})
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
  rule.onNodeWithTag("living-profile-avatar").assertIsDisplayed().assertHasClickAction()
  listOf("living-language-menu","living-drawer-theme").forEach{rule.onNodeWithTag(it).performScrollTo().assertIsDisplayed().assertHasClickAction()}
  captureLivingPng("dashboard-drawer-"+role+".png")
  android.os.ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("input keyevent 4")).use{it.readBytes()}
  rule.waitForIdle()
  assertDirectDestinations(role)
  rule.onNodeWithTag("living-nav-market").assertIsDisplayed().performClick()
  rule.onNodeWithTag("living-direct-title-explore").assertIsDisplayed()
  rule.onNodeWithTag("living-explore-search").assertIsDisplayed()
  val listingId=fixture().getJSONObject("market").getString("listing")
  // A clickable card merges descendant semantics; verify the actual photo in the unmerged tree.
  val previewTag="living-market-preview-"+listingId
  rule.waitUntil(20000){rule.onAllNodesWithTag(previewTag,useUnmergedTree=true).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag(previewTag,useUnmergedTree=true).assertIsDisplayed()
  val listingCard=rule.onNodeWithTag("living-market-card-"+listingId)
  listingCard.assertIsDisplayed().assertIsEnabled().performClick()
  readyTag("living-market-hero-back")
  rule.onNodeWithTag("living-market-hero-back").assertIsDisplayed().performClick()
  listingCard.assertIsDisplayed()
  rule.onNodeWithTag("b5-field-city").assertDoesNotExist()
  rule.onNodeWithTag("living-explore-filters").performClick()
  rule.onNodeWithTag("b5-field-city").assertExists()
  rule.onNodeWithTag("living-explore-filters").performClick()
  rule.onNodeWithTag("b5-field-city").assertDoesNotExist()
  if(role=="tenant"){
   rule.onNodeWithTag("living-market-page-count").assertExists()
   fill("living-explore-search","zz_aucune_annonce_fixture_zz")
   rule.onNodeWithTag("living-explore-submit").performScrollTo().performClick()
   visible("Aucun résultat")
   listingCard.assertDoesNotExist()
   rule.onNodeWithTag("living-explore-reset").performScrollTo().performClick()
   readyTag("living-market-card-"+listingId)
  }
  rule.onNodeWithTag("living-direct-back").assertIsDisplayed().assertIsEnabled().performClick()
  rule.onNodeWithTag("living-hero-"+role).assertIsDisplayed()
  val firstHomeAction=rule.onNodeWithTag("living-quick-0").assertIsDisplayed().assertIsEnabled()
  val firstBounds=firstHomeAction.fetchSemanticsNode().boundsInRoot
  val fixedDock=rule.onNodeWithTag("living-fixed-dock").fetchSemanticsNode().boundsInRoot
  assertTrue("Primary role action must be visible above the dock",firstBounds.height>0f&&firstBounds.bottom<=fixedDock.top+1f)
  val secondHomeAction=rule.onNodeWithTag(if(role=="owner")"living-quick-1" else "living-home-declare-payment")
   .assertIsDisplayed().assertIsEnabled()
  assertTrue("Both immediate role actions must be above the dock",
   secondHomeAction.fetchSemanticsNode().boundsInRoot.bottom<=fixedDock.top+1f)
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
   try{
     if(destination in 3..4){
      rule.onNodeWithTag("living-drawer-open").assertIsDisplayed().assertIsEnabled().performClick()
      rule.waitUntil(5000){rule.onAllNodesWithTag("living-drawer-ready",useUnmergedTree=true).fetchSemanticsNodes().size==1}
      rule.onNodeWithTag(if(destination==3)"living-drawer-services" else "living-drawer-4").assertIsDisplayed().assertIsEnabled().performClick()
     }else rule.onNodeWithTag("living-nav-"+destination).assertIsDisplayed().assertIsEnabled().performClick()
    }catch(e:Throwable){android.util.Log.e("LoyableQualification","ROOT_NAV role="+role+" target="+destination+" stage=control");throw e}
   rule.waitForIdle()
   val heading=if(destination==0)"living-hero-"+role else "living-route-heading-"+destination
   val routeTag="living-route-"+destination
   try{
    // Observe the active pane and the visible heading independently of merged accessibility nodes.
    rule.waitUntil(5_000){rule.onAllNodesWithTag(routeTag,useUnmergedTree=true).fetchSemanticsNodes().size==1}
    rule.onNodeWithTag(heading,useUnmergedTree=true).assertIsDisplayed()
    if(destination in 0..2)rule.onNodeWithTag("living-nav-"+destination).assertIsSelected()
    (0..4).filter{it!=destination}.forEach{other->
     rule.onNodeWithTag("living-route-"+other,useUnmergedTree=true).assertIsNotDisplayed()
    }
   }catch(error:Throwable){
    // Record only synthetic role and numeric UI state, never the Compose tree or text.
    runCatching{
     val selected=(0..3).filter{index->rule.onAllNodes(hasTestTag("living-nav-"+index) and isSelected()).fetchSemanticsNodes().isNotEmpty()}
     val roots=(0..4).filter{index->rule.onAllNodesWithTag("living-route-"+index,useUnmergedTree=true).fetchSemanticsNodes().isNotEmpty()}
     val headingCount=rule.onAllNodesWithTag(heading,useUnmergedTree=true).fetchSemanticsNodes().size
     android.util.Log.i("LoyableNavProof","role="+role+" target="+destination+" selected="+selected.joinToString(",")+" roots="+roots.joinToString(",")+" heading="+headingCount)
    }
    // A secure fixture window can refuse a capture; never disable that protection.
    runCatching{captureLivingPng("navigation-failure-"+role+"-"+destination+".png")}
    throw error
   }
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
   val compactTabs=listOf(0,1,4).map{i->rule.onNodeWithTag("property-workspace-tab-"+i).assertIsDisplayed().fetchSemanticsNode().boundsInWindow}
   assertTrue("The three property destinations must share one row",compactTabs.zipWithNext().all{(left,right)->left.right<=right.left+1f&&kotlin.math.abs(left.top-right.top)<=1f})
   rule.onNodeWithTag("property-list-refresh").assertIsDisplayed().assertHasClickAction().assertHeightIsAtLeast(androidx.compose.ui.unit.Dp(48f))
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
  rule.waitUntil(5000){rule.onAllNodesWithTag("living-drawer-ready",useUnmergedTree=true).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag("living-drawer-4").assertIsDisplayed().assertIsEnabled().performClick()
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
  rule.onNodeWithTag("living-drawer-open").performClick()
  rule.waitUntil(5000){rule.onAllNodesWithTag("living-drawer-ready",useUnmergedTree=true).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag("living-drawer-services").performClick()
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
  rule.onNodeWithTag("living-route-heading-3",useUnmergedTree=true).assertIsDisplayed()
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
   property.retry.value="operation" to "synthetic event"
   finance.amount.value="12500"
   assertEquals("",finance.label.value)
   assertEquals("",property.amount.value)
   assertEquals(2,finance.tab.intValue)
   assertNull(finance.retry.value)
   val fresh=PropertyWorkspaceDraft(0)
   assertEquals("",fresh.label.value)
   assertEquals(0,fresh.tab.intValue)
   assertNull(fresh.retry.value)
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
  pressSystemBack()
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
