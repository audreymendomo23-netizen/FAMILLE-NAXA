package cm.naxa.cotiz
import androidx.compose.ui.test.*
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test
import org.junit.Assert.*
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.UUID
class DrawNativeLiveTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 private val group="90000000-0000-4000-8000-000000000011"
 private val cycle="90000000-0000-4000-8000-000000000012"
 private fun waitTag(tag:String){try{compose.waitUntil(45000){compose.onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("DRAW missing tag "+tag,e)}}
 private fun click(tag:String){waitTag(tag);compose.onNodeWithTag(tag).performScrollTo().performClick()}
 private fun input(tag:String,value:String){waitTag(tag);val node=compose.onNodeWithTag(tag);node.performScrollTo();node.performTextClearance();node.performTextInput(value)}
 private fun state(text:String){try{compose.waitUntil(45000){compose.onAllNodes(hasTestTag("draw-state") and hasText(text,substring=false)).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("DRAW expected state "+text,e)}}
 private fun visible(text:String){try{compose.waitUntil(45000){compose.onAllNodesWithText(text,substring=false).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("DRAW expected text "+text,e)}}
 private fun signIn(n:String){
  visible("Connexion")
  waitTag("cotiz-login-phone");waitTag("cotiz-login-password")
  val phone=compose.onNodeWithTag("cotiz-login-phone");val password=compose.onNodeWithTag("cotiz-login-password")
  // Both fields must be cleared by the actual application on account switch, before the test enters anything.
  phone.assert(SemanticsMatcher.expectValue(SemanticsProperties.EditableText,AnnotatedString("")))
  password.assert(SemanticsMatcher.expectValue(SemanticsProperties.EditableText,AnnotatedString("")))
  input("cotiz-login-phone","+237000000"+n);input("cotiz-login-password","Cotiz-fixture-only-123!")
  phone.assert(SemanticsMatcher.expectValue(SemanticsProperties.EditableText,AnnotatedString("+237000000"+n)))
  val login=compose.onNodeWithText("Se connecter",substring=false);compose.waitUntil(45000){compose.onAllNodes(hasText("Se connecter",substring=false) and isEnabled()).fetchSemanticsNodes().isNotEmpty()};login.performScrollTo().performClick()
  visible("Identité contrôlée, sans garantie financière")
  visible("Fixture finance "+n)
  visible("Finance")
  compose.onNodeWithText("Finance",substring=false).performScrollTo().performClick();click("finance-group-"+group);click("finance-cycle-"+cycle);waitTag("draw-state")
 }
 private fun signOut(){val out=compose.onNodeWithText("Se déconnecter",substring=false);compose.waitUntil(45000){compose.onAllNodes(hasText("Se déconnecter",substring=false) and isEnabled()).fetchSemanticsNodes().isNotEmpty()};out.performScrollTo().performClick();visible("Connexion");compose.onNodeWithText("Finance",substring=false).assertDoesNotExist()}
 @Test fun drawMeetingActualNativeThreeActorsAndMinutes(){
  signIn("212");state("Préparation")
  input("draw-eligibility","Registre des parts validé en réunion");click("draw-freeze");state("Liste figée")
  for(i in 0..2)input("draw-rank-"+i,(i+1).toString())
  input("draw-date","2026-11-30");input("draw-note","Décision verbale de la réunion");click("draw-adopt");click("draw-record");state("À valider")
  compose.onNodeWithTag("draw-approve").assertDoesNotExist();signOut()
  signIn("213");state("À valider");click("draw-approve");state("Officiel — validé en réunion");signOut()
  signIn("211");state("Officiel — validé en réunion");waitTag("draw-pv");compose.onNodeWithTag("draw-pv").assertIsEnabled()
  compose.onNodeWithTag("draw-freeze").assertDoesNotExist()
  input("draw-contest-note","Recours native DRAW depuis mon compte");click("draw-contest")
  visible("Recours native DRAW depuis mon compte — pending")
  signOut()
  // Verify the actual saved official result with a separately authenticated member session.
  val api=CotizApi(BuildConfig.COTIZ_B1_ENDPOINT)
  val token=(api.call("login",JSONObject().put("phone","+237000000211").put("password","Cotiz-fixture-only-123!").put("device_id",UUID.randomUUID().toString()).put("device_label","Draw native proof")) as JSONObject).getString("access_token")
  try{
   val snapshot=api.call("b2_snapshot",JSONObject().put("group_id",group),token) as JSONObject
   val cs=snapshot.getJSONArray("cycles");val row=(0 until cs.length()).map{cs.getJSONObject(it)}.single{it.getString("id")==cycle}
   val d=row.getJSONObject("draw_record");assertEquals("official",d.getString("state"));assertEquals(3,d.getJSONArray("order").length());assertEquals("pending",d.getJSONArray("contests").getJSONObject(0).getString("state"))
   val out=ByteArrayOutputStream();writeCotizReceiptStream(out,JSONObject(d.toString()).put("purpose","meeting_draw"));assertTrue(out.toByteArray().decodeToString().startsWith("%PDF"));assertTrue(cotizReceiptLines(JSONObject(d.toString()).put("purpose","meeting_draw")).any{it.contains(d.getString("publication_id"))})
  }finally{api.call("logout",token=token)}
 }
}
