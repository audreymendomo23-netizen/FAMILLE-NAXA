package cm.naxa.bootik

import android.content.ContentValues
import android.graphics.Bitmap
import android.graphics.Color
import android.os.Build
import android.os.Environment
import android.os.SystemClock
import android.provider.MediaStore
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import java.util.UUID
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
 private fun open(proof:Boolean){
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
   BootikTheme{Column(Modifier.verticalScroll(rememberScrollState())){
    if(proof)BootikB2bTours(api,session,site.id,info.getString("activity"))
    else BootikB2bDocuments(api,session,site.id,info.getString("activity"),info.getString("order"),orderState="partially_delivered")
   }}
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
  rule.onNodeWithTag("bootik-discrepancy-amount").performTextInput("1")
  rule.onNodeWithTag("bootik-discrepancy-reason").performTextInput("Carton endommagé")
  rule.onNodeWithTag("bootik-discrepancy-submit").assertIsEnabled().performClick()
  rule.waitUntil(15000){rule.onAllNodesWithText("Refus de réception enregistré.").fetchSemanticsNodes().size==1}
  rule.onNodeWithText("Quantité refusée : 1.000000").performScrollTo().assertIsDisplayed()
  tagged("bootik-logistics-issue-br")
  rule.onNodeWithText("Confirmer l’émission").assertIsEnabled().performClick()
  rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-logistics-export").fetchSemanticsNodes().size==1}
  rule.onNodeWithText("Bon de réception").assertIsDisplayed()
  rule.onNodeWithText("Document non fiscal").assertExists()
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
  check(Build.VERSION.SDK_INT>=29){"Connected fixture requires MediaStore Downloads (API 29+)"}
  val instrumentation=InstrumentationRegistry.getInstrumentation()
  val context=instrumentation.targetContext
  val resolver=context.contentResolver
  val device=UiDevice.getInstance(instrumentation)
  val basename="bootik-synthetic-proof-"+UUID.randomUUID().toString().take(12)
  val fixture=requireNotNull(resolver.insert(
   MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),
   ContentValues().apply{
    put(MediaStore.MediaColumns.DISPLAY_NAME,"$basename.png")
    put(MediaStore.MediaColumns.MIME_TYPE,"image/png")
    put(MediaStore.MediaColumns.RELATIVE_PATH,Environment.DIRECTORY_DOWNLOADS+"/")
    put(MediaStore.MediaColumns.IS_PENDING,1)
   }
  )){"Could not prepare synthetic Android Downloads fixture"}
  try{
   val bitmap=Bitmap.createBitmap(24,16,Bitmap.Config.ARGB_8888)
   try{
    bitmap.eraseColor(Color.WHITE)
    for(x in 4..19)bitmap.setPixel(x,7,Color.BLUE)
    requireNotNull(resolver.openOutputStream(fixture,"w")).use{
     check(bitmap.compress(Bitmap.CompressFormat.PNG,100,it)){"Could not encode synthetic PNG"}
    }
   }finally{bitmap.recycle()}
   check(resolver.update(fixture,ContentValues().apply{put(MediaStore.MediaColumns.IS_PENDING,0)},null,null)==1)
   open(false)
   tagged("bootik-logistics-load")
   tagged("bootik-logistics-open-bc")
   rule.onNodeWithTag("bootik-logistics-unsigned").assertExists()
   rule.onNodeWithTag("bootik-paper-received").assertDoesNotExist()
   tagged("bootik-paper-pick")

   // Exercise the actual ACTION_OPEN_DOCUMENT activity; never inject or stub its result URI.
   val documentsUi=Pattern.compile("com\\.(?:android|google\\.android)\\.documentsui")
   check(device.wait(Until.hasObject(By.pkg(documentsUi).depth(0)),10000)){"Android system document picker did not open"}
   val pkg=requireNotNull(device.currentPackageName)
   check(documentsUi.matcher(pkg).matches()){"Expected the system DocumentsUI package"}
   val file=By.pkg(pkg).text(Pattern.compile(Pattern.quote(basename)+"(?:\\.png)?"))
   val downloads=By.pkg(pkg).text("Downloads")
   if(!clickPickerNode(device,file,3500)){
    val openRoots=By.pkg(pkg).desc("Show roots")
    if(device.hasObject(openRoots)){
     check(clickPickerNode(device,openRoots,4000)){"DocumentsUI roots menu unavailable on the CI emulator"}
     device.waitForIdle(1500)
    }
    check(clickPickerNode(device,downloads,8000)){"DocumentsUI Downloads root unavailable"}
    device.waitForIdle(1500)
    check(clickPickerNode(device,file,10000)){"Synthetic PNG not selectable in the system document picker"}
   }
   check(device.wait(Until.hasObject(By.pkg(context.packageName).depth(0)),10000)){
    "System picker did not return to BOOTIK"
   }
   tagged("bootik-paper-upload")
   rule.onNodeWithTag("bootik-paper-confirm").assertIsEnabled().performClick()
   rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-paper-received").fetchSemanticsNodes().size==1}
   rule.onNodeWithTag("bootik-paper-received").performScrollTo().assertIsDisplayed()
   rule.onNodeWithTag("bootik-logistics-unsigned").assertExists()
   rule.onNodeWithTag("bootik-paper-pick").assertDoesNotExist()
   tagged("bootik-paper-read")
   rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-paper-image").fetchSemanticsNodes().size==1}
   rule.onNodeWithTag("bootik-paper-image").performScrollTo().assertIsDisplayed()
  }finally{resolver.delete(fixture,null,null)}
 }

}
