package cm.naxa.bootik

import android.content.Intent
import android.content.pm.PackageManager
import android.os.Process
import android.net.Uri
import android.os.SystemClock
import android.provider.DocumentsContract
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.StaleObjectException
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.json.JSONObject
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.net.URL
import java.security.KeyStore
import java.security.cert.CertificateFactory
import java.util.regex.Pattern
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManagerFactory

@RunWith(AndroidJUnit4::class)
class BootikB2bConnectedScreenTest {
 @get:Rule val rule=createComposeRule()
 private val args get()=InstrumentationRegistry.getArguments()
 private fun arg(name:String)=requireNotNull(args.getString(name))
 private fun tap(label:String){
  rule.waitUntil(15000){rule.onAllNodesWithText(label).fetchSemanticsNodes().size==1}
  rule.onNodeWithText(label).performScrollTo().assertIsEnabled().performClick()
 }
 private fun open(proof:Boolean,pickerInitialDirectory:Uri?=null){
  // Only the connection to the ephemeral, pinned fixture is injected. Payload and response are real.
  check(args.getString("bootikB2bConnected")=="1")
  val info=JSONObject(String(android.util.Base64.decode(arg("bootikB2bSession"),android.util.Base64.URL_SAFE or android.util.Base64.NO_PADDING),Charsets.UTF_8))
  val site=BootikSite(info.getString("site"),"Recette")
  val session=BootikSession(info.getString("token"),info.getString("member"),info.getString("organization"),
   if(proof)"staff" else "promoteur",listOf(site),Long.MAX_VALUE,functionCode=if(proof)"delivery" else null)
  val cert=CertificateFactory.getInstance("X.509").generateCertificate(android.util.Base64.decode(arg("bootikB2bCert"),android.util.Base64.DEFAULT).inputStream())
  val ks=KeyStore.getInstance(KeyStore.getDefaultType()).apply{load(null);setCertificateEntry("fixture",cert)}
  val tm=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()).apply{init(ks)}
  val tls=SSLContext.getInstance("TLS").apply{init(null,tm.trustManagers,null)}
  val api=BootikApi("https://localhost:18443/functions/v1/bootik-gateway",fixtureRequest={path,body,token->
   require(path=="operation"&&token==session.token)
   val conn=URL("https://localhost:18443/functions/v1/bootik-gateway/operation").openConnection() as HttpsURLConnection
   try{
    conn.sslSocketFactory=tls.socketFactory
    conn.requestMethod="POST";conn.doOutput=true;conn.connectTimeout=5000;conn.readTimeout=10000
    conn.setRequestProperty("Content-Type","application/json")
    conn.setRequestProperty("Origin","https://bootik-d7k.pages.dev")
    conn.setRequestProperty("Authorization","Bearer "+token)
    conn.outputStream.use{it.write(body.toString().toByteArray(Charsets.UTF_8))}
    check(conn.responseCode==200){"Fixture HTTP "+conn.responseCode}
    JSONObject(conn.inputStream.bufferedReader().use{it.readText()})
   } finally{conn.disconnect()}
  })
  rule.setContent{
   CompositionLocalProvider(LocalBootikPaperInitialDirectory provides pickerInitialDirectory){
    BootikTheme{Column(Modifier.verticalScroll(rememberScrollState())){
     if(proof)BootikB2bTours(api,session,site.id,info.getString("activity"))
     else BootikB2bDocuments(api,session,site.id,info.getString("activity"),info.getString("order"),orderState="partially_delivered")
    }}
   }
  }
 }
 @Test fun driverRegistersProofFromTour(){
  open(true)
  tap("Charger les tournées");tap("2026-12-20 · Zone essai");tap("Saisir la preuve")
  rule.onNode(hasText("Nom du réceptionnaire") and hasSetTextAction()).performScrollTo().performTextInput("Personne fiction")
  tap("Enregistrer la preuve")
  rule.waitUntil(15000){rule.onAllNodesWithText("Preuve enregistrée.").fetchSemanticsNodes().size==1}
  // The global acknowledgement is shown before the authenticated route refresh completes.
  val persisted=hasText("Preuve enregistrée")
  rule.waitUntil(15000){rule.onAllNodes(persisted).fetchSemanticsNodes().size==1}
  rule.onNode(persisted).performScrollTo().assertIsDisplayed()
 }
 @Test fun retailerReadsNonFiscalDocument(){
  open(false)
  tap("Consulter les pièces de livraison")
  val result=hasText("Document interne non fiscal",substring=true) and hasText("570 FCFA",substring=true)
  rule.waitUntil(15000){rule.onAllNodes(result).fetchSemanticsNodes().size==1}
  rule.onNode(result).performScrollTo().assertIsDisplayed()
 }
 private fun tagged(tag:String){
  rule.waitUntil(15000){rule.onAllNodesWithTag(tag).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag(tag).performScrollTo().assertIsEnabled().performClick()
 }
 @Test fun retailerRefusesOneUnitAndIssuesTypedReceiptFromAcceptedEvent(){
  open(false)
  tagged("bootik-logistics-load")
  tagged("bootik-discrepancy-open")
  // The refusal form is already visible in a dialog, not in the parent scrolling list.
  rule.onNodeWithTag("bootik-discrepancy-amount").assertIsDisplayed().performTextInput("1")
  rule.onNodeWithTag("bootik-discrepancy-reason").assertIsDisplayed().performTextInput("Carton endommagé")
  // Finish editing through normal Android keyboard dismissal before the form leaves composition.
  val device=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
  if(device.executeShellCommand("dumpsys input_method").lineSequence().any {
    it.trimStart().startsWith("mInputShown=true") || it.trimStart().startsWith("mShowRequested=true")
  }) device.pressBack()
  rule.waitForIdle()
  rule.onNodeWithTag("bootik-discrepancy-submit").assertIsDisplayed().assertIsEnabled().performClick()
  rule.waitUntil(15000){rule.onAllNodesWithText("Refus de réception enregistré.").fetchSemanticsNodes().size==1}
  rule.onNodeWithText("Quantité refusée : 1.000000").performScrollTo().assertIsDisplayed()
  tagged("bootik-logistics-issue-br")
  rule.onNodeWithText("Confirmer l’émission").assertIsEnabled().performClick()
  rule.waitUntil(15000){
   val node=rule.onAllNodes(hasTestTag("bootik-logistics-export") and isEnabled())
   node.fetchSemanticsNodes().size==1
  }
  rule.onNodeWithText("Bon de réception").assertIsDisplayed()
  rule.onNodeWithText("Document non fiscal").assertExists()
  // Close the genuine preview and verify the refreshed list before ActivityScenario destroys the host.
  rule.onNodeWithText("Fermer").assertIsEnabled().performClick()
  rule.waitUntil(15000){
   rule.onAllNodesWithTag("bootik-logistics-export").fetchSemanticsNodes().isEmpty() &&
    rule.onAllNodesWithTag("bootik-logistics-open-br").fetchSemanticsNodes().size==1
  }
  rule.waitForIdle()
  rule.onNodeWithTag("bootik-logistics-open-br").performScrollTo().assertIsDisplayed()
 }
 @Test fun retailerReadsUploadedPaperFromAuthorizedDocument(){
  open(false)
  tagged("bootik-logistics-load")
  tagged("bootik-logistics-open-bc")
  rule.onNodeWithTag("bootik-paper-received").assertExists()
  tagged("bootik-paper-read")
  rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-paper-image").fetchSemanticsNodes().size==1}
  rule.onNodeWithTag("bootik-paper-image").performScrollTo().assertIsDisplayed()
 }

 private fun clickPickerNode(device:UiDevice,selector:BySelector,timeoutMs:Long):Boolean{
  val deadline=SystemClock.uptimeMillis()+timeoutMs
  while(SystemClock.uptimeMillis()<deadline){
   try{
    // A new accessibility snapshot for each attempt; no UiObject2 survives a drawer animation.
    val node=device.findObject(selector)
    if(node!=null){node.click();return true}
   }catch(_:StaleObjectException){
    // The same strictly matched system control is located again, never a different file.
   }
   SystemClock.sleep(100)
  }
  return false
 }
 @Test fun retailerDepositsPaperViaSystemDocumentPicker(){
  check(args.getString("bootikB2bConnected")=="1")
  val instrumentation=InstrumentationRegistry.getInstrumentation()
  val context=instrumentation.targetContext
  val device=UiDevice.getInstance(instrumentation)
  fun fixturePackageState()=device.executeShellCommand("dumpsys package cm.naxa.bootik.test")
  fun stopped(state:String)=Regex("stopped=(true|false)").find(state)?.groupValues?.get(1)
  fun queriedRoots()=device.executeShellCommand("logcat -d -s BootikPickerFixture:I '*:S'").contains("queryRoots=true")
  val initialState=fixturePackageState()
  val registered=initialState.contains(BootikPickerFixtureProvider.AUTHORITY)
  val initialStopped=stopped(initialState)
  var activated=false
  var finalStopped=initialStopped
  fun diagnostics()="registered=$registered; stopped_before=$initialStopped; stopped_after=$finalStopped; activated=$activated; query_roots_seen=${queriedRoots()}"
  check(registered){"Synthetic DocumentsProvider not registered (${diagnostics()})"}
  if(initialStopped=="true"){
   val result=device.executeShellCommand("am start -W -n cm.naxa.bootik.test/cm.naxa.bootik.BootikPickerFixtureActivationActivity")
   activated=result.contains("Status: ok")
   finalStopped=stopped(fixturePackageState())
   check(activated&&finalStopped=="false"){"Ordinary fixture Activity did not clear stopped state (${diagnostics()})"}
   device.waitForIdle(1500)
  }
  val uri=DocumentsContract.buildDocumentUri(BootikPickerFixtureProvider.AUTHORITY,BootikPickerFixtureProvider.PROOF)
  fun hasPickerGrant()=context.checkUriPermission(uri,Process.myPid(),Process.myUid(),
   Intent.FLAG_GRANT_READ_URI_PERMISSION)==PackageManager.PERMISSION_GRANTED
  check(!hasPickerGrant()){"App must not have access to the synthetic proof before choosing it"}
  val folder=DocumentsContract.buildDocumentUri(BootikPickerFixtureProvider.AUTHORITY,BootikPickerFixtureProvider.ROOT_DIR)
  // The secondary fixture uses Android's built-in Downloads root, never a stubbed picker result.
  val downloadName="bootik-paper-device-${SystemClock.elapsedRealtime()}.png"
  val download=if(android.os.Build.VERSION.SDK_INT>=29){
   val values=android.content.ContentValues().apply{
    put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME,downloadName)
    put(android.provider.MediaStore.MediaColumns.MIME_TYPE,"image/png")
    put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH,android.os.Environment.DIRECTORY_DOWNLOADS+"/")
    put(android.provider.MediaStore.MediaColumns.IS_PENDING,1)
   }
   val resolver=context.contentResolver
   val target=requireNotNull(resolver.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI,values))
   try{
    val bitmap=android.graphics.Bitmap.createBitmap(24,16,android.graphics.Bitmap.Config.ARGB_8888)
    try{
     bitmap.eraseColor(android.graphics.Color.BLUE)
     requireNotNull(resolver.openOutputStream(target)).use{check(bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it))}
    }finally{bitmap.recycle()}
    val publish=android.content.ContentValues().apply{put(android.provider.MediaStore.MediaColumns.IS_PENDING,0)}
    check(resolver.update(target,publish,null,null)==1)
   }catch(e:Exception){resolver.delete(target,null,null);throw e}
   target
  }else null
  try{
  open(false,pickerInitialDirectory=folder)
   tagged("bootik-logistics-load")
   tagged("bootik-logistics-open-bc")
   rule.onNodeWithTag("bootik-logistics-unsigned").assertExists()
   rule.onNodeWithTag("bootik-paper-received").assertDoesNotExist()
   tagged("bootik-paper-pick")

   // Exercise the actual ACTION_OPEN_DOCUMENT activity; never inject or stub its result URI.
   val documentsUi=Pattern.compile("com\\.(?:android|google\\.android)\\.documentsui")
   val resolver=By.clazz("com.android.internal.app.ResolverActivity")
   // UiDevice.currentPackageName is derived from accessibility events and can lag the
   // actual window after an external Activity launch. Inspect the active UI or the
   // focused Android window independently before deciding the chooser never opened.
   fun currentPickerPackage():String?{
    val active=instrumentation.uiAutomation.rootInActiveWindow?.packageName?.toString()
    val eventPackage=device.currentPackageName
    return sequenceOf(active,eventPackage)
     .filterNotNull().firstOrNull{documentsUi.matcher(it).matches()}
   }
   val focusedDocumentsUi=Regex("""\b(com\.(?:android|google\.android)\.documentsui)/""")
   fun windowManagerPickerPackage():String? =
    device.executeShellCommand("dumpsys window windows").lineSequence()
     .filter{it.contains("mCurrentFocus=")}
     .mapNotNull{focusedDocumentsUi.find(it)?.groupValues?.get(1)}.firstOrNull()
   fun isDocumentsUiForeground()=currentPickerPackage()!=null || windowManagerPickerPackage()!=null
   fun isResolverForeground()=device.currentPackageName=="com.android.intentresolver" ||
    device.currentPackageName=="com.google.android.intentresolver" ||
    (device.currentPackageName=="android" && device.hasObject(resolver))
   val deadline=android.os.SystemClock.uptimeMillis()+15_000L
   var pkg:String?=null
   while(android.os.SystemClock.uptimeMillis()<deadline){
    val foreground=currentPickerPackage()?:windowManagerPickerPackage()
    if(foreground!=null&&device.hasObject(By.pkg(foreground))){
     pkg=foreground
     break
    }
    android.os.SystemClock.sleep(200)
   }
   val pickerPackage=checkNotNull(pkg){
    "Android system document picker not ready: foreground_documentsui=${isDocumentsUiForeground()}; "+
     "foreground_bootik=${device.currentPackageName==context.packageName}; "+
     "foreground_resolver=${isResolverForeground()}; accessible_documentsui=${device.hasObject(By.pkg(documentsUi))}; "+
     diagnostics()
   }
   val fixtureName=BootikPickerFixtureProvider.FILENAME
   val file=By.pkg(pickerPackage).text(fixtureName)
   val description=By.pkg(pickerPackage).desc(Pattern.compile(".*"+Pattern.quote(fixtureName)+".*"))
   fun selectExactFile()=clickPickerNode(device,file,4000)||clickPickerNode(device,description,3000)
   var pickedFromDownloads=false
   if(!selectExactFile()){
    // Some system picker builds ignore the initial location. Use only chooser controls, after they settle.
    val source=By.pkg(pickerPackage).text(BootikPickerFixtureProvider.TITLE)
    val roots=By.pkg(pickerPackage).desc("Show roots")
    device.waitForIdle(1500)
    if(!device.hasObject(source)){
     check(clickPickerNode(device,roots,6000)){"System chooser did not expose the roots control after settling (${diagnostics()})"}
     device.waitForIdle(1500)
    }
    if(clickPickerNode(device,source,3500)){
     device.waitForIdle(1500)
     check(selectExactFile()){"Android system source opened but the exact synthetic file is not selectable (${diagnostics()})"}
    }else{
     check(download!=null){"Registered test-only source is not listed in the Android system roots (${diagnostics()})"}
     val downloads=By.pkg(pickerPackage).text("Downloads")
     check(clickPickerNode(device,downloads,6000)){"Android system chooser did not expose Downloads (${diagnostics()})"}
     device.waitForIdle(1500)
     val knownFile=By.pkg(pickerPackage).text(downloadName)
     val knownDescription=By.pkg(pickerPackage).desc(Pattern.compile(".*"+Pattern.quote(downloadName)+".*"))
     check(clickPickerNode(device,knownFile,6500)||clickPickerNode(device,knownDescription,3000)){"Synthetic proof was not selectable in Downloads (${diagnostics()})"}
     pickedFromDownloads=true
    }
   }
   // The Compose host may be the test activity, not the target package at AX depth zero.
   // Require the real result-derived preview, not a foreground package name as a proxy.
   try{
    rule.waitUntil(15000){
     try{rule.onAllNodesWithTag("bootik-paper-upload").fetchSemanticsNodes().size==1}
     catch(e:IllegalStateException){
      if(e.message?.contains("No compose hierarchies found")==true)false else throw e
     }
    }
   }catch(e:androidx.compose.ui.test.ComposeTimeoutException){
    val returned=!isDocumentsUiForeground()&&!isResolverForeground()
    android.util.Log.e("BootikPickerFixture","PAPER_PICKER_CHECK returned="+returned+
     " downloads="+pickedFromDownloads+" testProviderGrant="+(!pickedFromDownloads&&hasPickerGrant()))
    throw e
   }
   if(!pickedFromDownloads)check(hasPickerGrant()){"System picker returned without the exact read grant"}
   android.util.Log.i("BootikPickerFixture","PAPER_SYSTEM_PICKER_RETURN downloads="+pickedFromDownloads+" preview=true")
   tagged("bootik-paper-upload")
   rule.onNodeWithTag("bootik-paper-confirm").assertIsEnabled().performClick()
   rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-paper-received").fetchSemanticsNodes().size==1}
   rule.onNodeWithTag("bootik-paper-received").performScrollTo().assertIsDisplayed()
   rule.onNodeWithTag("bootik-logistics-unsigned").assertExists()
   rule.onNodeWithTag("bootik-paper-pick").assertDoesNotExist()
   tagged("bootik-paper-read")
   rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-paper-image").fetchSemanticsNodes().size==1}
   rule.onNodeWithTag("bootik-paper-image").performScrollTo().assertIsDisplayed()
  }finally{download?.let{context.contentResolver.delete(it,null,null)}}
 }

}
