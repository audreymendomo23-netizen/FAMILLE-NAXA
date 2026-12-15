package cm.naxa.bootik

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.net.URL
import java.security.KeyStore
import java.security.cert.CertificateFactory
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
    else BootikB2bDocuments(api,session,site.id,info.getString("activity"),info.getString("order"))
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
}
