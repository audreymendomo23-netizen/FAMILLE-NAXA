package cm.naxa.cotiz
import androidx.compose.ui.test.*
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.graphics.asAndroidBitmap
import com.google.zxing.BinaryBitmap
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import java.util.UUID
class B1NativeQrLiveTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 private fun visible(text:String){compose.waitUntil(35000){compose.onAllNodesWithText(text,substring=false).fetchSemanticsNodes().isNotEmpty()}}
 private fun click(text:String){compose.onNodeWithText(text,substring=false).performScrollTo().performClick()}
 @Test fun renderedQrResolvesOnlyAllowedFieldsAndRevokes(){
  val api=CotizApi(BuildConfig.COTIZ_B1_ENDPOINT)
  visible("Connexion")
  compose.onNodeWithTag("cotiz-login-phone").performTextInput("+237000000204")
  compose.onNodeWithTag("cotiz-login-password").performTextInput("Cotiz-fixture-only-123!")
  click("Se connecter");visible("Fixture QR owner");click("COTIZ ID")
  click("Créer QR");compose.waitUntil(35000){compose.onAllNodesWithTag("cotiz-id-qr").fetchSemanticsNodes().isNotEmpty()}
  val image=compose.onNodeWithTag("cotiz-id-qr").performScrollTo().captureToImage().asAndroidBitmap()
  val pixels=IntArray(image.width*image.height);image.getPixels(pixels,0,image.width,0,0,image.width,image.height)
  val raw=QRCodeReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(image.width,image.height,pixels)))).text
  assertTrue(raw.matches(Regex("[0-9a-f]{64}")))
  compose.onNodeWithTag("cotiz-id-code").assertTextEquals(raw)
  val reader=api.call("register",JSONObject().put("phone","+237000000205").put("password","Cotiz-fixture-only-123!").put("device_id",UUID.randomUUID().toString()).put("name","Fixture QR reader").put("accept_terms",true).put("terms_version","fixture-b1")) as JSONObject
  val token=reader.getString("access_token");val payload=JSONObject().put("token",raw)
  try{
   val resolved=api.call("share_resolve",payload,token) as JSONObject
   assertTrue(resolved.getBoolean("verified"));assertEquals(setOf("verified"),resolved.keys().asSequence().toSet())
   visible("Révoquer")
   val oldTag=compose.onNodeWithText("Révoquer",substring=false).fetchSemanticsNode().config[SemanticsProperties.TestTag]
   assertTrue(oldTag.startsWith("cotiz-id-revoke-"))
   // Keep both shares alive to verify revocation is scoped to the selected share.
   // The optional name requires affirmative consent.
   val consent=compose.onNode(isToggleable())
   consent.performScrollTo().assertIsOff().performClick().assertIsOn()
   click("Créer QR")
   compose.waitUntil(35000){compose.onAllNodesWithTag("cotiz-id-qr").fetchSemanticsNodes().isNotEmpty()&&compose.onAllNodesWithText(raw,substring=false).fetchSemanticsNodes().isEmpty()}
   val namedImage=compose.onNodeWithTag("cotiz-id-qr").performScrollTo().captureToImage().asAndroidBitmap()
   val namedPixels=IntArray(namedImage.width*namedImage.height)
   namedImage.getPixels(namedPixels,0,namedImage.width,0,0,namedImage.width,namedImage.height)
   val namedRaw=QRCodeReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(namedImage.width,namedImage.height,namedPixels)))).text
   assertNotEquals(raw,namedRaw)
   compose.onNodeWithTag("cotiz-id-code").assertTextEquals(namedRaw)
   val namedPayload=JSONObject().put("token",namedRaw)
   val named=api.call("share_resolve",namedPayload,token) as JSONObject
   assertTrue(named.getBoolean("verified"))
   assertEquals("Fixture QR owner",named.getString("name"))
   assertEquals(setOf("verified","name"),named.keys().asSequence().toSet())
   compose.waitUntil(35000){compose.onAllNodesWithText("Révoquer",substring=false).fetchSemanticsNodes().size==2}
   val currentTag=compose.onAllNodesWithText("Révoquer",substring=false).fetchSemanticsNodes().map{it.config[SemanticsProperties.TestTag]}.single{it!=oldTag}
   assertTrue(currentTag.startsWith("cotiz-id-revoke-"))
   compose.onNodeWithTag(oldTag).performScrollTo().performClick()
   compose.waitUntil(35000){compose.onAllNodesWithTag(oldTag).fetchSemanticsNodes().isEmpty()}
   compose.onNodeWithTag("cotiz-id-qr").assertExists()
   compose.onNodeWithTag("cotiz-id-code").assertTextEquals(namedRaw)
   assertTrue(runCatching{api.call("share_resolve",payload,token)}.isFailure)
   val stillNamed=api.call("share_resolve",namedPayload,token) as JSONObject
   assertTrue(stillNamed.getBoolean("verified"));assertEquals("Fixture QR owner",stillNamed.getString("name"))
   assertEquals(setOf("verified","name"),stillNamed.keys().asSequence().toSet())
   compose.onNodeWithTag(currentTag).performScrollTo().performClick()
   compose.waitUntil(35000){compose.onAllNodesWithTag("cotiz-id-qr").fetchSemanticsNodes().isEmpty()}
   compose.onAllNodesWithTag("cotiz-id-code").assertCountEquals(0)
   assertTrue(runCatching{api.call("share_resolve",namedPayload,token)}.isFailure)
  }finally{api.call("logout",token=token)}
  click("Se déconnecter");visible("Connexion")
 }
}
