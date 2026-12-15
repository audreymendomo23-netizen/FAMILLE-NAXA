package cm.naxa.bootik

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import cm.naxa.bootik.data.BootikLocalDatabase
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
class BootikMyNaxaConnectedLoginTest {
 @get:Rule val rule=createComposeRule()

 @Test fun provisionalOwnerConfiguresAccessThenSignsIn(){
  val args=InstrumentationRegistry.getArguments()
  // This connected-only test is launched with a fresh synthetic account on a disposable runner.
  org.junit.Assume.assumeTrue(args.getString("bootikMyNaxaConnected")=="1")
  val fixture=JSONObject(String(android.util.Base64.decode(requireNotNull(args.getString("bootikMyNaxaAccount")),android.util.Base64.URL_SAFE or android.util.Base64.NO_PADDING),Charsets.UTF_8))
  val cert=CertificateFactory.getInstance("X.509").generateCertificate(android.util.Base64.decode(requireNotNull(args.getString("bootikB2bCert")),android.util.Base64.DEFAULT).inputStream())
  val store=KeyStore.getInstance(KeyStore.getDefaultType()).apply{load(null);setCertificateEntry("fixture",cert)}
  val tm=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()).apply{init(store)}
  val tls=SSLContext.getInstance("TLS").apply{init(null,tm.trustManagers,null)}
  val endpoint="https://localhost:18443/functions/v1/bootik-gateway"
  val db=Room.inMemoryDatabaseBuilder(InstrumentationRegistry.getInstrumentation().targetContext,BootikLocalDatabase::class.java).build()
  val api=BootikApi(endpoint,installationId=fixture.getString("installation"),fixtureRequest={path,body,token->
   require(path in setOf("login","change-password"))
   val conn=URL("$endpoint/$path").openConnection() as HttpsURLConnection
   try{
    conn.sslSocketFactory=tls.socketFactory
    conn.instanceFollowRedirects=false;conn.requestMethod="POST";conn.doOutput=true;conn.connectTimeout=5000;conn.readTimeout=10000
    conn.setRequestProperty("Content-Type","application/json")
    token?.let{conn.setRequestProperty("Authorization","Bearer "+it)}
    conn.outputStream.use{it.write(body.toString().toByteArray(Charsets.UTF_8))}
    val status=conn.responseCode
    check(status in 200..299){"BO/first-login HTTP "+status}
    if(status==204)JSONObject() else JSONObject(conn.inputStream.bufferedReader().use{it.readText()})
   } finally{conn.disconnect()}
  })
  fun login(identifier:String,password:String){
   rule.onNodeWithTag("login-identifier").performScrollTo().performTextClearance()
   rule.onNodeWithTag("login-identifier").performTextInput(identifier)
   rule.onNodeWithTag("login-password").performTextInput(password)
   rule.onNodeWithTag("login-submit").performScrollTo().assertIsEnabled().performClick()
  }
  fun see(text:String){
   rule.waitUntil(20000){rule.onAllNodesWithText(text).fetchSemanticsNodes().size==1}
   rule.onNodeWithText(text).performScrollTo().assertIsDisplayed()
  }
  fun enter(label:String,value:String){
   rule.onNode(hasText(label) and hasSetTextAction()).performScrollTo().performTextInput(value)
  }
  try{
   rule.setContent{BootikTheme{BootikConnectedScreen(api,db.scoped(),{})}}
   login(fixture.getString("initial"),fixture.getString("temporary"))
   see("Configurer mon accès")
   enter("Nouvel identifiant (BK-NOM)",fixture.getString("personal"))
   enter("Nouveau mot de passe",fixture.getString("password"))
   enter("Confirmer le nouveau mot de passe",fixture.getString("password"))
   rule.onNodeWithText("Confirmer le changement").performScrollTo().assertIsEnabled().performClick()
   see("Mot de passe changé. Reconnectez-vous.")
   login(fixture.getString("personal"),fixture.getString("password"))
   see("Créer un PIN personnel à quatre chiffres")
   InstrumentationRegistry.getInstrumentation().sendStatus(0,android.os.Bundle().apply{putString("bootikMyNaxaResult","BOOTIK_MY_NAXA_ANDROID_SETUP_PASS")})
  }finally{db.close()}
 }
}
