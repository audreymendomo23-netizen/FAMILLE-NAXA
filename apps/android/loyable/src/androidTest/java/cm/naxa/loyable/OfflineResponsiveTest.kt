package cm.naxa.loyable

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import org.json.JSONObject

@RunWith(AndroidJUnit4::class)
class OfflineResponsiveTest {
 @get:Rule val rule=createAndroidComposeRule<ComponentActivity>()
 @Test fun encryptedCopyReadOnlyAndResponsive(){
  val context=rule.activity.applicationContext
  val store=OfflineSummaryStore(context)
  val p="synthetic local passphrase"
  val s=NativeSession("fixture-member","fixture-org","owner",System.currentTimeMillis()+3600000,"fixture",null,"fixture-device",false,true,true,true)
  val d=JSONObject("""{"sites":[{"name":"PRIVATE_SITE"}],"units":[],"leases":[],"dues":[{"balance":25000}],"payments":[]}""")
  store.clear()
  try{
   val v=store.save(d,s,p);assertEquals(25000L,v.getLong("balance"));assertFalse(v.toString().contains("PRIVATE_SITE"))
   try{store.read("incorrect long passphrase");fail("Wrong secret accepted")}catch(_:Exception){}
   val raw=OfflineSummaryCodec.seal(v,p);assertFalse(raw.contains("\"balance\""))
   try{OfflineSummaryCodec.open(raw,p,v.getLong("expires"));fail("Expired accepted")}catch(_:Exception){}
   val api=LoyableAuth(context)
   rule.setContent{MaterialTheme{Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState())){OfflineSummaryPanel(api,null,"fr")}}}
   rule.onNodeWithTag("offline-passphrase").performTextInput(p)
   rule.onNodeWithText("Ouvrir la copie locale",substring=false).performClick()
   rule.waitUntil(20000){rule.onAllNodesWithText("Solde des échéances : 25000 FCFA").fetchSemanticsNodes().isNotEmpty()}
   rule.onNodeWithText("Enregistrer la synthèse",substring=false).assertDoesNotExist()
   rule.onNodeWithText("Fermer la copie",substring=false).performScrollTo().assertIsDisplayed().performClick()
   rule.onNodeWithText("Solde des échéances : 25000 FCFA").assertDoesNotExist()
   rule.onNodeWithText("Effacer la copie",substring=false).performScrollTo().performClick()
   rule.onNodeWithText("Ouvrir la copie locale",substring=false).assertDoesNotExist()
   assertFalse(store.has())
  }finally{store.clear()}
 }
}
