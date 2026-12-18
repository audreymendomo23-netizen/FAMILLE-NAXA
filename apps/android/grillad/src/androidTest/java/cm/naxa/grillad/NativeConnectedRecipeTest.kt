package cm.naxa.grillad
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.json.JSONArray
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class NativeConnectedRecipeTest {
 @get:Rule val ui=createAndroidComposeRule<MainActivity>()
 private fun id()=UUID.randomUUID().toString()
 private fun readyText(label:String){ui.waitUntil(60000){ui.onAllNodes(hasText(label,substring=false) and isEnabled()).fetchSemanticsNodes().isNotEmpty()}}
 /** Real Android credential screen, exclusively on the disposable CI emulator.
  * The fixture credential belongs to the emulator, never a GrillaD account. */
 private fun confirmDevice(cancelFirst:Boolean=false){
  check(BuildConfig.DEBUG&&BuildConfig.GRILLAD_LOCAL_RECIPE)
  val automation=InstrumentationRegistry.getInstrumentation().uiAutomation
  fun systemCredentialVisible():Boolean{
   val root=automation.rootInActiveWindow?:return false
   val pkg=root.packageName?.toString().orEmpty()
   return pkg=="com.android.settings"||pkg=="com.android.systemui"
  }
  fun open(){
   ui.waitUntil(30000){ui.onAllNodes(hasTestTag("grillad.device.authenticate") and isEnabled()).fetchSemanticsNodes().size==1}
   ui.onNodeWithTag("grillad.device.authenticate").performScrollTo().assertIsDisplayed().assertIsEnabled().performClick()
   val until=android.os.SystemClock.elapsedRealtime()+20000
   while(!systemCredentialVisible()&&android.os.SystemClock.elapsedRealtime()<until)android.os.SystemClock.sleep(200)
   assertTrue("Android system credential window required",systemCredentialVisible())
   // The system window can appear before its PIN field is ready. Confirm stable input focus, not only its package.
   val readyUntil=android.os.SystemClock.elapsedRealtime()+10000
   var inputReady=false
   while(android.os.SystemClock.elapsedRealtime()<readyUntil){
    val root=automation.rootInActiveWindow
    val focused=root?.findFocus(android.view.accessibility.AccessibilityNodeInfo.FOCUS_INPUT)
    if(systemCredentialVisible()&&focused!=null&&(focused.isEditable||focused.isPassword)){inputReady=true;break}
    android.os.SystemClock.sleep(100)
   }
   // Some Keyguard PIN layouts expose keypad buttons rather than an editable accessibility node.
   // Preserve the real system authentication and report which layout was observed; never inject a success.
   stage(if(inputReady)"NATIVE_DEVICE_INPUT_FOCUSED" else "NATIVE_DEVICE_SYSTEM_KEYPAD_LAYOUT")
   assertTrue("Android credential window must remain foreground",systemCredentialVisible())
  }
  fun shell(command:String){android.os.ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command)).use{it.readBytes()}}
  val appPackage=InstrumentationRegistry.getInstrumentation().targetContext.packageName
  fun waitForApp(timeout:Long,ready:()->Boolean){
   ui.waitUntil(timeout){
    if(automation.rootInActiveWindow?.packageName?.toString()!=appPackage) false
    else try{ready()}catch(e:IllegalStateException){
     if(e.message?.contains("No compose hierarchies found")==true)false else throw e
    }
   }
  }
  open()
  if(cancelFirst){
   check(systemCredentialVisible())
   // Android Back may first close only a focused system PIN keyboard.
   // Prefer the system's cancel action, then allow one further Back while
   // the credential screen still owns the window. Never back out of the app.
   val root=automation.rootInActiveWindow
   val cancel=listOf("Cancel","Annuler").asSequence()
     .flatMap { label -> root?.findAccessibilityNodeInfosByText(label).orEmpty().asSequence() }
     .firstOrNull { node -> node.isVisibleToUser && node.isEnabled && node.isClickable &&
       (node.text?.toString()?.trim()?.lowercase() in setOf("cancel","annuler") ||
        node.contentDescription?.toString()?.trim()?.lowercase() in setOf("cancel","annuler")) }
   val cancelled=cancel?.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_CLICK)==true
   if(!cancelled&&systemCredentialVisible()){
    shell("input keyevent KEYCODE_BACK")
    val elapsed=android.os.SystemClock.elapsedRealtime()+2500
    while(systemCredentialVisible()&&android.os.SystemClock.elapsedRealtime()<elapsed)android.os.SystemClock.sleep(100)
    if(systemCredentialVisible())shell("input keyevent KEYCODE_BACK")
   }
   waitForApp(20000){ui.onAllNodesWithTag("grillad.device.error").fetchSemanticsNodes().size==1}
   ui.onNodeWithTag("grillad.device.gate").assertExists()
   ui.onNodeWithTag("grillad.workspace.content").assertDoesNotExist()
   ui.onNodeWithText("GRILLAD — Hors ligne").assertDoesNotExist()
   stage("NATIVE_DEVICE_CANCEL_BLOCKS_ACCESS")
   open()
  }
  // Enter the CI fixture's credential through the real Android system UI.
  // Do not use an injected app callback or fake a successful activity result.
  shell("input text 482619")
  shell("input keyevent KEYCODE_ENTER")
  stage("NATIVE_DEVICE_CREDENTIAL_SUBMITTED")
  // Do not query Compose while the real Android credential screen owns the window.
  waitForApp(60000){
   ui.onAllNodesWithTag("grillad.device.gate").fetchSemanticsNodes().isEmpty()&&
    (ui.onAllNodesWithTag("grillad.workspace.content").fetchSemanticsNodes().isNotEmpty()||
     ui.onAllNodesWithText("GRILLAD — Hors ligne",substring=false).fetchSemanticsNodes().isNotEmpty())
  }
  ui.onNodeWithTag("grillad.device.gate").assertDoesNotExist()
  ui.onNodeWithTag("grillad.device.error").assertDoesNotExist()
  stage("NATIVE_DEVICE_CONFIRMED")
 }
 private fun stage(name:String){android.util.Log.i("GRILLAD_RECIPE_STAGE",name)}
 /** Independent pre-auth visual evidence: no fixture credentials are read or entered. */
 @Test fun liquidAccessVisualEvidence(){liquidAccessExercise(false)}
 @Test fun liquidAccessPerformanceEvidence(){liquidAccessExercise(true)}
 private fun liquidAccessExercise(measure:Boolean){
  check(BuildConfig.DEBUG&&BuildConfig.GRILLAD_LOCAL_RECIPE)
  // Write to the tested application's private directory, matching run-as collection.
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  ui.onNodeWithText("Français",substring=false).performClick()
  ui.onNodeWithTag("grillad.auth.liquid.login").assertExists()
  android.os.SystemClock.sleep(1200)
  if(measure){
   val reset=InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("dumpsys gfxinfo cm.naxa.grillad reset")
   android.os.ParcelFileDescriptor.AutoCloseInputStream(reset).use{it.readBytes()}
  }
  ui.onNodeWithText("Mot de passe oublié",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.recovery").performScrollTo().assertIsDisplayed()
  android.os.SystemClock.sleep(900) // capture readable dwell on test video only
  assertEquals(1,ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size)
  ui.onNodeWithText("← Retour à la connexion",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.login").assertExists()
  ui.onNodeWithText("Première connexion avec invitation",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.invite").performScrollTo().assertIsDisplayed()
  android.os.SystemClock.sleep(900) // capture readable dwell on test video only
  assertEquals(5,ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size)
  ui.onNodeWithText("← Retour à la connexion",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.login").assertExists()
  assertEquals(2,ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size)
  android.os.SystemClock.sleep(2200) // test-only dwell; no delay in production
  if(measure){
   val frameStats=InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("dumpsys gfxinfo cm.naxa.grillad framestats")
   android.os.ParcelFileDescriptor.AutoCloseInputStream(frameStats).use{input->File(context.filesDir,"grillad-emulator-framestats.txt").outputStream().use{output->input.copyTo(output)}}
   stage("AUTH_LIQUID_PERFORMANCE_PASS")
  }else stage("AUTH_LIQUID_VIDEO_PASS")
 }
 @Test fun realNativeLoginPinRolesAndDurableFifo(){
  check(BuildConfig.DEBUG&&BuildConfig.GRILLAD_LOCAL_RECIPE&&BuildConfig.GRILLAD_API_URL=="http://127.0.0.1:4182/functions/v1/grillad")
  // B3 media contract: real Android bitmap encoding, bounds, white alpha background, invalid input.
  val original=android.graphics.Bitmap.createBitmap(128,64,android.graphics.Bitmap.Config.ARGB_8888)
  val bytes=java.io.ByteArrayOutputStream().also{check(original.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it))}.toByteArray()
  original.recycle()
  for(logo in listOf(true,false)){
   val encoded=normalizeGrilladMenuMedia(bytes,logo)
   assertTrue(encoded.startsWith("data:image/jpeg;base64,")&&encoded.length<=340000)
   val raw=android.util.Base64.decode(encoded.substringAfter(","),android.util.Base64.DEFAULT)
   val bitmap=checkNotNull(android.graphics.BitmapFactory.decodeByteArray(raw,0,raw.size))
   try{assertEquals(if(logo)384 else 768,bitmap.width);assertEquals(if(logo)384 else 432,bitmap.height);assertTrue(android.graphics.Color.red(bitmap.getPixel(0,0))>=240)}finally{bitmap.recycle()}
  }
  assertTrue(runCatching{normalizeGrilladMenuMedia(byteArrayOf(1,2,3),true)}.isFailure)
  stage("MENU_MEDIA_ENCODING_PASS")
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  // Real PDF bytes, rasterized with Android PdfRenderer; the QR must decode to the published URL.
  val pdf=File(context.cacheDir,"grillad-menu-recipe.pdf")
  val menuUrl="https://grillad.pages.dev/#menu=12345678-1234-1234-1234-123456789abc"
  try{
   writeClassicMenu(context,android.net.Uri.fromFile(pdf),MenuDocument("Carte de recette","Point de test",listOf(MenuLine("Poisson braisé","Poisson",3500,true)),false,0xFFC2410C.toInt(),null,null,menuUrl))
   assertTrue(pdf.length()>0)
   android.graphics.pdf.PdfRenderer(android.os.ParcelFileDescriptor.open(pdf,android.os.ParcelFileDescriptor.MODE_READ_ONLY)).use{renderer->
     assertEquals(1,renderer.pageCount)
     renderer.openPage(0).use{page->
      val bitmap=android.graphics.Bitmap.createBitmap(page.width*2,page.height*2,android.graphics.Bitmap.Config.ARGB_8888)
      try{
       bitmap.eraseColor(android.graphics.Color.WHITE)
       page.render(bitmap,null,null,android.graphics.pdf.PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
       val pixels=IntArray(bitmap.width*bitmap.height)
       bitmap.getPixels(pixels,0,bitmap.width,0,0,bitmap.width,bitmap.height)
       val source=com.google.zxing.RGBLuminanceSource(bitmap.width,bitmap.height,pixels)
       val binary=com.google.zxing.BinaryBitmap(com.google.zxing.common.HybridBinarizer(source))
       val result=com.google.zxing.qrcode.QRCodeReader().decode(binary,mapOf(com.google.zxing.DecodeHintType.TRY_HARDER to true))
       assertEquals(menuUrl,result.text)
      }finally{bitmap.recycle()}
     }
    }
  }finally{pdf.delete()}
  stage("MENU_PDF_QR_PASS")
  val accounts=JSONObject(File(context.filesDir,"grillad-recipe-accounts.json").readText())
  ui.onNodeWithText("English",substring=false).performClick()
  ui.onNodeWithText("GRILLAD professional access",substring=false).assertExists()
  ui.onNodeWithText("Fulfulde",substring=false).performClick()
  ui.onNodeWithText("Naatugol e nokkuure golle GRILLAD",substring=false).assertExists();ui.onNodeWithText("Naatugol e kisal",substring=false).assertExists()
  ui.onNodeWithText("Naatu",substring=false).assertExists()
  ui.onNodeWithText("Français",substring=false).performClick()
  ui.onNodeWithText("Accès professionnel GRILLAD",substring=false).assertExists()
  ui.onNodeWithTag("grillad.auth.photo.compact").performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.photo.expanded").assertExists()
  ui.activityRule.scenario.onActivity{it.onBackPressedDispatcher.onBackPressed()}
  ui.onNodeWithTag("grillad.auth.photo.compact").assertExists()
  stage("PHOTO_TRANSITION_PASS")
  // B4 first reception gate: verify real activity rotation before authenticating.
  fun captureAuth(name:String){
   ui.waitForIdle()
   val screenshot=checkNotNull(InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot())
   try{File(context.filesDir,name).outputStream().use{check(screenshot.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it))}}finally{screenshot.recycle()}
  }
  try{
   ui.activityRule.scenario.onActivity{it.requestedOrientation=android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE}
   ui.waitUntil(20000){context.resources.configuration.orientation==android.content.res.Configuration.ORIENTATION_LANDSCAPE}
   ui.onNodeWithText("Accès professionnel GRILLAD",substring=false).assertExists()
   ui.onNodeWithTag("grillad.auth.landscape.form").assertExists()
   val landscapeSubmit=ui.onNodeWithTag("grillad.auth.submit")
   if(ui.onAllNodesWithTag("grillad.auth.landscape.dock").fetchSemanticsNodes().isEmpty()&&!landscapeSubmit.isDisplayed())landscapeSubmit.performScrollTo()
   landscapeSubmit.assertIsDisplayed()
   assertEquals(1,ui.onAllNodesWithTag("grillad.auth.submit").fetchSemanticsNodes().size)
   assertTrue(ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size>=2)
   captureAuth("grillad-auth-landscape.png")
  }finally{
   ui.activityRule.scenario.onActivity{it.requestedOrientation=android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT}
  }
  ui.waitUntil(20000){context.resources.configuration.orientation==android.content.res.Configuration.ORIENTATION_PORTRAIT}
  ui.onNodeWithText("Accès professionnel GRILLAD",substring=false).assertExists()
  ui.onNodeWithText("Se connecter",substring=false).performScrollTo().assertIsDisplayed()
  captureAuth("grillad-auth-portrait.png")
  stage("AUTH_ROTATION_PASS")
  // No real credentials entered during this gate; verify the unique active form.
  ui.onNodeWithTag("grillad.auth.liquid.login").assertExists()
  ui.onNodeWithText("Mot de passe oublié",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.recovery").assertExists()
  ui.onNodeWithTag("grillad.auth.liquid.login").assertDoesNotExist()
  ui.onNodeWithText("Envoyer la demande",substring=false).performScrollTo().assertIsDisplayed()
  assertEquals(1,ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size)
  ui.onNodeWithTag("grillad.auth.liquid.recovery").performScrollTo()
  captureAuth("grillad-auth-liquid-recovery.png")
  ui.onNodeWithText("← Retour à la connexion",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.login").assertExists()
  ui.onNodeWithText("Première connexion avec invitation",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.invite").assertExists()
  ui.onNodeWithText("Activer mon compte",substring=false).performScrollTo().assertIsDisplayed()
  assertEquals(5,ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size)
  ui.onNodeWithTag("grillad.auth.liquid.invite").performScrollTo()
  captureAuth("grillad-auth-liquid-invite.png")
  ui.onNodeWithText("← Retour à la connexion",substring=false).performScrollTo().performClick()
  ui.onNodeWithTag("grillad.auth.liquid.login").assertExists()
  ui.onNodeWithTag("grillad.auth.liquid.invite").assertDoesNotExist()
  assertEquals(2,ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size)
  stage("AUTH_LIQUID_STAGES_PASS")
  // B4 P2: actual emulator font setting, not a mocked density.
  fun shell(command:String):String=android.os.ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand(command)).bufferedReader().use{it.readText().trim()}
  val originalFont=shell("settings get system font_scale")
  fun setFont(value:String){shell("settings put system font_scale "+value)}
  fun restoreFont(){if(originalFont=="null"||originalFont.isBlank())shell("settings delete system font_scale")else setFont(originalFont)}
  fun waitFont(expected:Float){ui.waitUntil(20000){var matched=false;ui.activityRule.scenario.onActivity{matched=kotlin.math.abs(it.resources.configuration.fontScale-expected)<.05f};matched}}
  try{
   setFont("1.5");waitFont(1.5f)
   ui.onNodeWithText("Accès professionnel GRILLAD",substring=false).assertExists()
   ui.onNodeWithText("Se connecter",substring=false).performScrollTo().assertIsDisplayed()
   assertTrue(ui.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size>=2)
   captureAuth("grillad-auth-large-font.png")
  }finally{restoreFont()}
  waitFont(originalFont.toFloatOrNull()?:1f)
  stage("AUTH_LARGE_FONT_PASS")
  val seller=accounts.getJSONObject("seller")
  // Exercise the same real form for the initial, rotated and post-FIFO logins.
  // No direct API substitute, automatic retry or sensitive diagnostics.
  fun submitLogin(role:String,phase:String,rememberForOffline:Boolean=false){
   val account=accounts.getJSONObject(role)
   val identifier=ui.onNodeWithTag("grillad.auth.identifier")
   val secret=ui.onNodeWithTag("grillad.auth.password")
   val optIn=ui.onNodeWithTag("grillad.auth.remember")
   val login=ui.onNodeWithTag("grillad.auth.submit")
   ui.waitUntil(30000){ui.onAllNodesWithTag("grillad.auth.liquid.login").fetchSemanticsNodes().size==1&&ui.onAllNodesWithTag("grillad.auth.identifier").fetchSemanticsNodes().size==1&&ui.onAllNodesWithTag("grillad.auth.password").fetchSemanticsNodes().size==1}
   ui.waitForIdle()
   stage("ROLE_LOGIN_FORM_READY_"+phase)
   val landscape=ui.onAllNodesWithTag("grillad.auth.landscape.form").fetchSemanticsNodes().isNotEmpty()
   val scrollTag="grillad.auth.landscape.scroll"
   if(landscape)assertEquals(1,ui.onAllNodesWithTag(scrollTag).fetchSemanticsNodes().size)
   // The real identifier field must transfer focus via the keyboard Next action.
   // Wait for viewport placement after IME resize; do not replace text in a hidden field.
   identifier.performScrollTo().assertIsDisplayed().assertIsEnabled().performClick()
   identifier.performTextReplacement(account.getString("phone"))
   if(landscape){
    // Require the real keyboard and a usable scroll viewport before transferring focus.
    ui.waitUntil(10000){
     var visible=false
     ui.activityRule.scenario.onActivity{activity->
      val insets=androidx.core.view.ViewCompat.getRootWindowInsets(activity.window.decorView)
      visible=insets!=null&&insets.isVisible(androidx.core.view.WindowInsetsCompat.Type.ime())
     }
     visible
    }
    ui.waitForIdle()
    assertEquals(1,ui.onAllNodesWithTag(scrollTag).fetchSemanticsNodes().size)
    identifier.assertIsFocused()
    stage("AUTH_LANDSCAPE_IME_OPEN_"+phase)
   }
   identifier.performImeAction()
   ui.waitUntil(10000){
    ui.onAllNodes(hasTestTag("grillad.auth.password") and isFocused()).fetchSemanticsNodes().size==1
   }
   ui.waitForIdle()
   secret.performScrollTo()
   ui.waitUntil(10000){secret.isDisplayed()}
   secret.assertIsDisplayed().assertIsEnabled().assertIsFocused()
   stage("ROLE_LOGIN_PASSWORD_READY_"+phase)
   secret.performTextReplacement(account.getString("password"))
   ui.waitForIdle()
   val editable=androidx.compose.ui.semantics.SemanticsProperties.EditableText
   check(identifier.fetchSemanticsNode().config[editable].length==account.getString("phone").length){"Identifier input not retained: "+phase}
   check(secret.fetchSemanticsNode().config[editable].length==account.getString("password").length){"Password input not retained: "+phase}
   secret.performImeAction()
   ui.waitUntil(15000){
    var hidden=false
    ui.activityRule.scenario.onActivity{activity->
     val insets=androidx.core.view.ViewCompat.getRootWindowInsets(activity.window.decorView)
     hidden=insets!=null&&!insets.isVisible(androidx.core.view.WindowInsetsCompat.Type.ime())
    }
    hidden
   }
   ui.waitForIdle()
   stage("ROLE_LOGIN_KEYBOARD_CLOSED_"+phase)
   if(landscape){
    assertEquals(1,ui.onAllNodesWithTag(scrollTag).fetchSemanticsNodes().size)
    assertEquals(1,ui.onAllNodesWithTag("grillad.auth.identifier").fetchSemanticsNodes().size)
    assertEquals(1,ui.onAllNodesWithTag("grillad.auth.password").fetchSemanticsNodes().size)
    check(identifier.fetchSemanticsNode().config[editable].length==account.getString("phone").length){"Identifier lost on IME close: "+phase}
    check(secret.fetchSemanticsNode().config[editable].length==account.getString("password").length){"Password lost on IME close: "+phase}
    stage("AUTH_LANDSCAPE_INPUTS_RETAINED_"+phase)
   }
   optIn.performScrollTo().assertIsDisplayed().assertIsEnabled()
   val toggle=androidx.compose.ui.semantics.SemanticsProperties.ToggleableState
   val desired=if(rememberForOffline)androidx.compose.ui.state.ToggleableState.On else androidx.compose.ui.state.ToggleableState.Off
   if(optIn.fetchSemanticsNode().config[toggle]!=desired)optIn.performClick()
   check(optIn.fetchSemanticsNode().config[toggle]==desired){"Unexpected remember-session state: "+phase}
   stage("ROLE_LOGIN_INPUTS_READY_"+phase)
   assertEquals(1,ui.onAllNodesWithTag("grillad.auth.submit").fetchSemanticsNodes().size)
   ui.waitForIdle()
   fun dockVisible()=ui.onAllNodesWithTag("grillad.auth.landscape.dock").fetchSemanticsNodes().isNotEmpty()
   // IME and opt-in can reflow the viewport after the first visibility check.
   // For a scrollable form, re-reveal the real button if the final frame clipped it.
   if(!dockVisible())login.performScrollTo()
   var stableObservations=0
   ui.waitUntil(15000){
    if(login.isDisplayed()&&ui.onAllNodes(hasTestTag("grillad.auth.submit") and isEnabled()).fetchSemanticsNodes().size==1)
     stableObservations++ else stableObservations=0
    stableObservations>=3
   }
   val dockPresent=dockVisible()
   if(!dockPresent&&!login.isDisplayed())login.performScrollTo()
   login.assertIsDisplayed().assertIsEnabled()
   stage("ROLE_LOGIN_CTA_READY_"+phase)
   login.performClick()
   if(dockPresent)stage("AUTH_LANDSCAPE_DOCK_REACHABLE")
   stage("ROLE_LOGIN_SUBMITTED_"+phase)
   try{
    ui.waitUntil(60000){ui.onAllNodes(hasText("Nouvelle vente",substring=false) and isEnabled()).fetchSemanticsNodes().isNotEmpty()}
   }catch(e:androidx.compose.ui.test.ComposeTimeoutException){
    stage("ROLE_LOGIN_WORKSPACE_TIMEOUT_"+phase+"_form="+ui.onAllNodesWithTag("grillad.auth.liquid.login").fetchSemanticsNodes().size+"_device_gate="+ui.onAllNodesWithTag("grillad.device.gate").fetchSemanticsNodes().size+"_pending="+ui.onAllNodesWithTag("grillad.auth.pending").fetchSemanticsNodes().size+"_status="+ui.onAllNodesWithTag("grillad.auth.status").fetchSemanticsNodes().size)
    throw e
   }
   ui.onNodeWithTag("grillad.pin.input").assertDoesNotExist()
   ui.onNodeWithTag("grillad.device.gate").assertDoesNotExist()
   stage("ROLE_LOGIN_DIRECT_WORKSPACE_"+phase)
  }
  submitLogin("seller","seller_initial")
  ui.onNodeWithText("Créer votre code local",substring=false).assertDoesNotExist()
  stage("AUTH_DIRECT_WITHOUT_APP_PIN_PASS")
  ui.waitUntil(60000){ui.onAllNodesWithText("Nouvelle vente").fetchSemanticsNodes().isNotEmpty()}
  // Accessibility semantics on a real authenticated isolated fixture, not a TalkBack certification.
  ui.onNodeWithTag("grillad.navigation.tab.Accueil").assertIsSelected().assertHasClickAction()
  ui.onNodeWithTag("grillad.navigation.tab.Vente").assertIsNotSelected().assertHasClickAction()
  readyText("Nouvelle vente")
  captureAuth("grillad-workspace-seller-portrait.png")
  stage("NAVIGATION_BEGIN")
  ui.onNodeWithTag("grillad.navigation.tab.Vente").assertIsEnabled().performClick()
  ui.onNodeWithTag("grillad.navigation.destination.Ventes").assertExists()
  ui.onNodeWithTag("grillad.commerce.search").performScrollTo().assertExists().performTextInput("GRILLAD_NO_MATCH_93872")
  ui.onNode(hasText("Aucun résultat.",substring=false) or hasText("Aucun article disponible.",substring=false)).assertExists()
  ui.onNodeWithText("Effacer",substring=false).performClick()
  ui.onNodeWithText("Détails de la vente",substring=false).assert(SemanticsMatcher.keyIsDefined(androidx.compose.ui.semantics.SemanticsProperties.Heading))
  ui.onNodeWithTag("grillad.navigation.tab.Vente").assertIsSelected()
  stage("WORKSPACE_SEMANTICS_PASS")
  stage("COMMERCE_SEARCH_PASS")
  ui.onNodeWithTag("grillad.commerce.search").performScrollTo()
  // Require visibility after the actual IME/layout transition; the assertion remains mandatory.
  ui.waitUntil(10000){runCatching{ui.onNodeWithTag("grillad.commerce.search").assertIsDisplayed()}.isSuccess}
  ui.onNodeWithTag("grillad.commerce.search").assertIsDisplayed()
  captureAuth("grillad-workspace-sales-search.png")
  val detailCards=ui.onAllNodes(SemanticsMatcher("product detail action"){node->
   val tag=androidx.compose.ui.semantics.SemanticsProperties.TestTag
   node.config.contains(tag)&&node.config[tag].startsWith("grillad.commerce.card.detail.")
  })
  if(detailCards.fetchSemanticsNodes().isNotEmpty()){
   detailCards[0].performScrollTo().performClick()
   ui.onNodeWithTag("grillad.commerce.detail.sheet").assertExists()
   ui.onNodeWithTag("grillad.commerce.detail.close").performScrollTo().assertIsDisplayed()
   captureAuth("grillad-workspace-product-detail.png")
   ui.onNodeWithTag("grillad.commerce.detail.close").performScrollTo().performClick()
   ui.onNodeWithTag("grillad.commerce.search").assertExists()
   stage("COMMERCE_DETAIL_RETURN_PASS")
  }else stage("COMMERCE_DETAIL_FIXTURE_EMPTY")
  ui.onNodeWithTag("grillad.navigation.context").performClick()
  ui.onNodeWithText("Retour",substring=false).performClick()
  ui.onNodeWithTag("grillad.navigation.destination.Accueil").assertExists()
  ui.onNodeWithTag("grillad.navigation.tab.Préparations").performClick()
  ui.onNodeWithTag("grillad.navigation.destination.Préparations").assertExists()
  // One system Back must pop a route, not an obsolete search keyboard.
  ui.waitUntil(10000){
   var hidden=false
   ui.activityRule.scenario.onActivity{activity->
    val insets=androidx.core.view.ViewCompat.getRootWindowInsets(activity.window.decorView)
    hidden=insets!=null&&!insets.isVisible(androidx.core.view.WindowInsetsCompat.Type.ime())
   }
   hidden
  }
  ui.waitForIdle()
  stage("NAVIGATION_PREPARATION_IME_CLOSED")
  InstrumentationRegistry.getInstrumentation().sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK)
  ui.waitUntil(10000){ui.onAllNodesWithTag("grillad.navigation.destination.Accueil").fetchSemanticsNodes().size==1}
  ui.onNodeWithTag("grillad.navigation.destination.Accueil").assertExists()
  stage("NAVIGATION_SYSTEM_BACK_PASS")
  ui.onNodeWithTag("grillad.navigation.menu").performClick()
  ui.onNodeWithTag("grillad.navigation.drawer.Profil").assertExists()
  ui.onNodeWithTag("grillad.navigation.drawer.Paramètres").assertExists()
  ui.onNodeWithTag("grillad.navigation.drawer.Abonnement").assertDoesNotExist()
  ui.onNodeWithTag("grillad.navigation.drawer.Paramètres").performClick()
  ui.onNodeWithTag("grillad.navigation.destination.Paramètres").assertExists()
  ui.onNodeWithText("Sauvegarde",substring=false).assertDoesNotExist()
  ui.onNodeWithTag("grillad.navigation.tab.Accueil").performClick()
  ui.onNodeWithTag("grillad.navigation.destination.Accueil").assertExists()
  stage("NAVIGATION_PASS")
  readyText("Verrouiller");stage("LOCK");ui.onNodeWithText("Verrouiller",substring=false).assertIsEnabled().performClick()
  ui.waitUntil(30000){ui.onAllNodesWithTag("grillad.auth.liquid.login").fetchSemanticsNodes().size==1}
  ui.onNodeWithTag("grillad.workspace.content").assertDoesNotExist()
  stage("NON_REMEMBERED_LOCK_REAUTH_PASS")
  submitLogin("seller","seller_after_lock")
  ui.waitUntil(60000){ui.onAllNodesWithText("Nouvelle vente").fetchSemanticsNodes().isNotEmpty()}
  readyText("Déconnexion");stage("UNLOCK_WORKSPACE_READY");ui.onNodeWithText("Déconnexion",substring=false).assertIsEnabled().performClick()
  ui.waitUntil(30000){ui.onAllNodesWithText("Accès professionnel GRILLAD").fetchSemanticsNodes().isNotEmpty()}
  ui.waitForIdle();stage("SELLER_SIGNED_OUT_COMPOSITION_IDLE")
  // B4 P2: manager at wide landscape and owner at large font, real isolated auth without a redundant app PIN.
  fun clickReachable(node:SemanticsNodeInteraction){if(!node.isDisplayed())node.performScrollTo();node.assertIsDisplayed().assertIsEnabled().performClick()}
  fun loginRole(role:String){
   submitLogin(role,role)
   readyText("Nouvelle vente")
  }
  fun destination(name:String){
   val node=ui.onNodeWithTag("grillad.navigation.destination."+name)
   node.assertExists()
   ui.waitUntil(30000){ui.onAllNodesWithTag("grillad.workspace.content").fetchSemanticsNodes().isNotEmpty()}
   val bounds=ui.onNodeWithTag("grillad.workspace.content").fetchSemanticsNode().boundsInRoot
   assertTrue("Content area must remain usable: "+name,bounds.height>0f&&bounds.width>0f)
  }
  fun signOut(){readyText("Déconnexion");clickReachable(ui.onNodeWithText("Déconnexion",substring=false));ui.waitUntil(30000){ui.onAllNodesWithText("Accès professionnel GRILLAD").fetchSemanticsNodes().isNotEmpty()};ui.waitForIdle();stage("SIGNED_OUT_COMPOSITION_IDLE")}
  try{
   ui.activityRule.scenario.onActivity{it.requestedOrientation=android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE}
   ui.waitUntil(20000){context.resources.configuration.orientation==android.content.res.Configuration.ORIENTATION_LANDSCAPE}
   loginRole("manager")
   ui.onNodeWithTag("grillad.navigation.rail").assertExists()
   ui.onNodeWithTag("grillad.navigation.bottom").assertDoesNotExist()
   destination("Accueil")
   captureAuth("grillad-workspace-manager-landscape.png")
   clickReachable(ui.onNodeWithTag("grillad.navigation.tab.Vente"));destination("Ventes")
   clickReachable(ui.onNodeWithTag("grillad.navigation.menu"));clickReachable(ui.onNodeWithTag("grillad.navigation.drawer.Catalogue"));destination("Catalogue")
   clickReachable(ui.onNodeWithTag("grillad.navigation.tab.Préparations"));destination("Préparations")
   clickReachable(ui.onNodeWithTag("grillad.navigation.tab.Caisse"));destination("Caisse")
   captureAuth("grillad-workspace-cash-landscape.png")
   for(name in listOf("Dépenses","Achats","Rapports","Prévisions","Point journalier")){
    clickReachable(ui.onNodeWithTag("grillad.navigation.menu"));clickReachable(ui.onNodeWithTag("grillad.navigation.drawer."+name));destination(name)
    val evidenceName=when(name){"Dépenses"->"expenses";"Achats"->"purchases";"Rapports"->"reports";"Prévisions"->"forecast";else->"daily"}
    captureAuth("grillad-workspace-"+evidenceName+"-landscape.png")
   }
   clickReachable(ui.onNodeWithTag("grillad.navigation.menu"))
   clickReachable(ui.onNodeWithTag("grillad.navigation.drawer.Paramètres"));destination("Paramètres")
   ui.onNodeWithText("Sauvegarde",substring=false).assertDoesNotExist()
   clickReachable(ui.onNodeWithText("Sombre",substring=false))
   captureAuth("grillad-workspace-settings-dark.png")
   clickReachable(ui.onNodeWithText("Système",substring=false))
   signOut()
   ui.activityRule.scenario.onActivity{it.requestedOrientation=android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT}
   ui.waitUntil(20000){context.resources.configuration.orientation==android.content.res.Configuration.ORIENTATION_PORTRAIT}
   setFont("1.5");waitFont(1.5f)
   loginRole("owner")
   // First-use organization assistant is optional; validate that it can be deferred without losing access.
   ui.waitUntil(30000){ui.onAllNodesWithTag("grillad.organization.ready").fetchSemanticsNodes().isNotEmpty()||ui.onAllNodesWithTag("grillad.organization.setup").fetchSemanticsNodes().isNotEmpty()}
   if(ui.onAllNodesWithTag("grillad.organization.defer").fetchSemanticsNodes().isNotEmpty()){
    clickReachable(ui.onNodeWithTag("grillad.organization.defer"))
    ui.waitUntil(10000){ui.onAllNodesWithTag("grillad.organization.setup").fetchSemanticsNodes().isEmpty()}
   }
   ui.onNodeWithTag("grillad.navigation.large-font").assertExists()
   ui.onNodeWithTag("grillad.navigation.rail").assertDoesNotExist()
   listOf("Accueil","Vente","Préparations","Caisse").forEach{g->ui.onNodeWithTag("grillad.navigation.tab."+g).assertIsDisplayed().assertHasClickAction()}
   destination("Accueil")
   captureAuth("grillad-workspace-owner-large-font.png")
   clickReachable(ui.onNodeWithTag("grillad.navigation.tab.Vente"));destination("Ventes")
   clickReachable(ui.onNodeWithTag("grillad.navigation.menu"));clickReachable(ui.onNodeWithTag("grillad.navigation.drawer.Catalogue"));destination("Catalogue")
   clickReachable(ui.onNodeWithTag("grillad.navigation.menu"))
   clickReachable(ui.onNodeWithTag("grillad.navigation.drawer.Paramètres"));destination("Paramètres")
   ui.onNodeWithText("Sauvegarde",substring=false).assertExists()
   signOut()
  }finally{
   restoreFont()
   ui.activityRule.scenario.onActivity{it.requestedOrientation=android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT}
  }
  waitFont(originalFont.toFloatOrNull()?:1f)
  stage("WORKSPACE_ADAPTIVE_PASS")
  val api=ConnectedApi(BuildConfig.GRILLAD_API_URL,BuildConfig.GRILLAD_PUBLIC_KEY)
  // One real UI installation + one API installation per account. Logout does not free a device slot.
  val apiInstallations=listOf("owner","manager","seller").associateWith{id()}
  val org="d2000000-0000-0000-0000-000000000001";val site="d3000000-0000-0000-0000-000000000001";val other="d3000000-0000-0000-0000-000000000002"
  runBlocking {
   val sessions=mutableMapOf<String,JSONObject>()
   try{
    for(role in listOf("owner","manager","seller")){
     val a=accounts.getJSONObject(role);val s=api.call(obj("action" to "login","phone" to a.getString("phone"),"password" to a.getString("password"),"installation" to apiInstallations.getValue(role),"platform" to "android")) as JSONObject
     assertEquals(a.getString("id"),s.getString("user_id"));assertTrue(rows(s.getJSONArray("sites")).any{it.optString("site")==site&&it.optString("role")==role});assertEquals(role=="owner",rows(s.getJSONArray("sites")).any{it.optString("site")==other});sessions[role]=s
    }
    suspend fun call(role:String,b:JSONObject)=api.call(b,sessions.getValue(role).getString("access"))
    suspend fun mutate(role:String,op:String,p:JSONObject,event:String=id())=call(role,obj("action" to "mutate","org" to org,"site" to site,"event" to event,"operation" to op,"payload" to p))
    // A1: real isolated PostgREST persistence via Android transport, not UI simulation.
    suspend fun preference(role:String,point:String)=call(role,obj("action" to "organization_preference_get","org" to org,"site" to point)) as JSONObject
    suspend fun choose(mode:String,revision:Int)=call("owner",obj("action" to "organization_preference_set","org" to org,"site" to site,"mode" to mode,"revision" to revision)) as JSONObject
    var pref=preference("owner",site)
    for(mode in listOf("solo","team","multisite","solo")){
     val prior=pref.getInt("revision")
     val expected=prior+if(pref.optString("mode")==mode)0 else 1
     pref=choose(mode,prior)
     assertEquals(mode,pref.getString("mode"));assertEquals(expected,pref.getInt("revision"))
     val across=preference("owner",other)
     assertEquals(mode,across.getString("mode"));assertEquals(expected,across.getInt("revision"))
     assertEquals(expected,choose(mode,prior).getInt("revision"))
    }
    assertTrue(runCatching{choose("team",pref.getInt("revision")-1)}.isFailure)
    assertTrue(runCatching{preference("seller",site)}.isFailure)
    assertTrue(runCatching{call("seller",obj("action" to "organization_preference_set","org" to org,"site" to site,"mode" to "team","revision" to pref.getInt("revision")))}.isFailure)
    assertEquals("solo",preference("owner",site).getString("mode"))
    stage("A1_ORGANIZATION_PERSISTENCE_PASS")
    val item=id();mutate("owner","add_item",obj("name" to "Poulet braisé","family" to "Poulet","price" to 1000,"cost" to 400),item);mutate("manager","prepare",obj("item" to item,"qty" to 3));mutate("manager","open_cash",obj("opening" to 0))
    val user=sessions.getValue("seller").getString("user_id");val journal=GrilladUncertainJournal(context)
    val day=dayKey();val snapshot=call("owner",obj("action" to "snapshot","org" to org,"site" to site,"from" to day,"to" to day)) as JSONObject
    val cash=snapshot.getJSONObject("cash").getString("id")
    fun batch()=obj("action" to "offline_batch","org" to org,"site" to site,"event" to id(),"day" to day,"cash" to cash,"lines" to JSONArray().put(obj("event" to id(),"operation" to "sell","payload" to obj("item" to item,"qty" to 1,"price" to 1000,"received" to 1000))))
    val first=batch();val second=batch();journal.appendDraft(user,first);journal.appendDraft(user,second);journal.appendDraft(user,second);assertEquals(2,journal.count(user));val reopened=GrilladUncertainJournal(context);assertEquals(first.toString(),reopened.read(user).toString());assertNull(reopened.read(sessions.getValue("manager").getString("user_id")))
    assertTrue(runCatching{reopened.clear(user,second.getString("event"))}.isFailure)
    assertTrue(runCatching{reopened.appendDraft(user,batch().put("site",other))}.isFailure)
    for(req in listOf(first,second)){val x=call("seller",req) as JSONObject;assertEquals(1,x.getInt("count"));assertEquals(x.toString(),call("seller",req).toString());reopened.clear(user,req.getString("event"))}
    assertEquals(0,reopened.count(user));val final=call("owner",obj("action" to "snapshot","org" to org,"site" to site,"from" to day,"to" to day)) as JSONObject;assertEquals(2000L,final.getJSONObject("finance").getLong("ca"))
    val denied=runCatching{call("seller",obj("action" to "snapshot","org" to org,"site" to other,"from" to day,"to" to day))}.exceptionOrNull();assertEquals(403,(denied as GrilladApiError).status)
   }finally{for(s in sessions.values)runCatching{api.call(obj("action" to "logout"),s.getString("access"))}}
  }
  // Cold restart with actual loss of the isolated gateway transport.
  submitLogin("seller","seller_post_fifo",rememberForOffline=true)
  readyText("Nouvelle vente")
  ui.onNodeWithTag("grillad.navigation.tab.Vente").assertIsEnabled().performClick()
  ui.onNodeWithTag("grillad.commerce.search").performScrollTo().performTextInput("Poulet braisé")
  val seededDetail=ui.onAllNodes(SemanticsMatcher("seeded product detail"){node->
   val tag=androidx.compose.ui.semantics.SemanticsProperties.TestTag
   node.config.contains(tag)&&node.config[tag].startsWith("grillad.commerce.card.detail.")
  })
  ui.waitUntil(15000){seededDetail.fetchSemanticsNodes().size==1}
  // Search is a keyboard action, not a mutation. Keep the typed query and reveal a real result.
  ui.onNodeWithTag("grillad.commerce.search").performImeAction()
  ui.waitUntil(10000){
   var hidden=false
   ui.activityRule.scenario.onActivity{activity->
    val insets=androidx.core.view.ViewCompat.getRootWindowInsets(activity.window.decorView)
    hidden=insets!=null&&!insets.isVisible(androidx.core.view.WindowInsetsCompat.Type.ime())
   };hidden
  }
  ui.onNodeWithTag("grillad.commerce.search").assert(hasText("Poulet braisé",substring=true))
  seededDetail[0].performScrollTo().assertIsDisplayed()
  captureAuth("grillad-workspace-product-search-seeded.png")
  stage("COMMERCE_SEARCH_IME_RESULT_PASS")
  seededDetail[0].performClick()
  ui.onNodeWithTag("grillad.commerce.detail.close").performScrollTo().assertIsDisplayed()
  ui.onNodeWithTag("grillad.commerce.detail.photo").performScrollTo().assertIsDisplayed()
  captureAuth("grillad-workspace-product-photo.png")
  ui.onNodeWithTag("grillad.commerce.detail.title").performScrollTo().assertIsDisplayed()
  ui.onNodeWithTag("grillad.commerce.detail.price").assertIsDisplayed()
  captureAuth("grillad-workspace-product-detail.png")
  ui.onNodeWithTag("grillad.commerce.detail.close").performScrollTo().performClick()
  ui.onNodeWithTag("grillad.commerce.search").assertExists().assert(hasText("Poulet braisé",substring=true))
  stage("COMMERCE_SEEDED_DETAIL_PASS")
  // The fixture has exactly one remaining portion after two FIFO sales. Do not submit
  // this draft: preserve the subsequent offline replay's existing 3000 FCFA assertion.
  val basketOpen=ui.onNodeWithTag("grillad.basket.open")
  basketOpen.performScrollTo().assertIsDisplayed().assertIsEnabled().performClick()
  ui.onNodeWithTag("grillad.basket.sheet").assertExists()
  fun basketTag(prefix:String)=ui.onNode(SemanticsMatcher("unique seeded basket control"){node->
   val tag=androidx.compose.ui.semantics.SemanticsProperties.TestTag
   node.config.contains(tag)&&node.config[tag].startsWith(prefix)
  })
  val plus=basketTag("grillad.basket.plus.")
  val minus=basketTag("grillad.basket.minus.")
  val quantity=basketTag("grillad.basket.qty.")
  minus.performScrollTo().assertIsDisplayed().assertIsNotEnabled()
  plus.performScrollTo().assertIsDisplayed().assertIsEnabled().performClick()
  quantity.assert(hasText("1",substring=false))
  plus.assertIsNotEnabled()
  ui.onNodeWithTag("grillad.basket.submit").assertIsNotEnabled()
  captureAuth("grillad-workspace-basket-express.png")
  ui.onNodeWithText("Fermer le panier",substring=false).performClick()
  ui.onNodeWithTag("grillad.basket.sheet").assertDoesNotExist()
  basketOpen.performScrollTo().performClick()
  quantity.performScrollTo().assert(hasText("1",substring=false))
  minus.performScrollTo().assertIsEnabled().performClick()
  quantity.assert(hasText("0",substring=false))
  minus.assertIsNotEnabled()
  plus.assertIsEnabled()
  ui.onNodeWithTag("grillad.basket.submit").assertIsNotEnabled()
  ui.onNodeWithText("Fermer le panier",substring=false).performClick()
  stage("BASKET_EXPRESS_BOUNDS_AND_DRAFT_PASS")
  ui.onNodeWithTag("grillad.navigation.tab.Accueil").performClick()
  readyText("Nouvelle vente")
  stage("OFFLINE_BEGIN")
  runBlocking {
   var offline=false
   for(i in 0 until 20){
    val error=runCatching{api.call(obj("action" to "workspace"))}.exceptionOrNull()
    if(error is GrilladApiError&&error.status==0){offline=true;break}
    kotlinx.coroutines.delay(500)
   }
   assertTrue("Isolated transport must really fail",offline)
  }
  ui.activityRule.scenario.recreate()
  confirmDevice(cancelFirst=true)
  ui.waitUntil(60000){ui.onAllNodesWithText("GRILLAD — Hors ligne").fetchSemanticsNodes().isNotEmpty()}
  ui.onNodeWithText("Ventes",substring=false).performScrollTo().performClick()
  ui.onNodeWithText("Poulet braisé",substring=false).performScrollTo().performClick()
  ui.onNode(hasSetTextAction() and hasText("Quantité du lot")).performScrollTo().performTextInput("1")
  ui.onNode(hasSetTextAction() and hasText("Montant net déclaré du lot")).performScrollTo().performTextInput("1000")
  ui.onNodeWithText("Ajouter au lot",substring=false).performScrollTo().performClick()
  ui.onNodeWithText("Enregistrer le brouillon local",substring=false).performScrollTo().performClick()
  ui.waitUntil(10000){ui.onAllNodesWithText("Lot chiffré enregistré. En attente de confirmation serveur.").fetchSemanticsNodes().isNotEmpty()}
  val user=seller.getString("id")
  val stored=GrilladUncertainJournal(context);assertEquals(1,stored.count(user))
  val savedEvent=checkNotNull(stored.read(user)).getString("event")
  ui.activityRule.scenario.recreate()
  confirmDevice()
  ui.waitUntil(60000){ui.onAllNodesWithText("GRILLAD — Hors ligne").fetchSemanticsNodes().isNotEmpty()}
  assertEquals(savedEvent,checkNotNull(GrilladUncertainJournal(context).read(user)).getString("event"))
  stage("OFFLINE_RESTORE")
  runBlocking {
   var online=false
   for(i in 0 until 20){
    val error=runCatching{api.call(obj("action" to "workspace"))}.exceptionOrNull()
    if(error is GrilladApiError&&error.status==401){online=true;break}
    kotlinx.coroutines.delay(500)
   }
   assertTrue("Isolated transport restored",online)
  }
  ui.onNodeWithText("Reconnexion et vérification",substring=false).performScrollTo().performClick()
  readyText("Vérifier la même requête")
  ui.onNodeWithText("Vérifier la même requête",substring=false).performClick()
  ui.waitUntil(60000){GrilladUncertainJournal(context).count(user)==0}
  runBlocking {
   val owner=accounts.getJSONObject("owner")
   val session=api.call(obj("action" to "login","phone" to owner.getString("phone"),"password" to owner.getString("password"),"installation" to apiInstallations.getValue("owner"),"platform" to "android")) as JSONObject
   try{assertEquals(owner.getString("id"),session.getString("user_id"));val final=api.call(obj("action" to "snapshot","org" to org,"site" to site,"from" to dayKey(),"to" to dayKey()),session.getString("access")) as JSONObject;assertEquals(3000L,final.getJSONObject("finance").getLong("ca"));stage("REGISTERED_DEVICE_REUSE_PASS")}
   finally{api.call(obj("action" to "logout"),session.getString("access"))}
  }
  stage("OFFLINE_UI_SYNC_PASS")
 }
}
