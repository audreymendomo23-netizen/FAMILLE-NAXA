package cm.naxa.cotiz
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test
import org.junit.Assert.*
import org.json.JSONObject
import java.util.UUID
class B2NativeLiveTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 private val api=CotizApi(BuildConfig.COTIZ_B1_ENDPOINT)
 private val group="90000000-0000-4000-8000-000000000001";private val cycle="90000000-0000-4000-8000-000000000002";private val obligation="90000000-0000-4000-8000-000000000003"
 private fun waitTag(tag:String){try{compose.waitUntil(45000){compose.onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("Expected tag "+tag,e)}}
 private fun clickTag(tag:String){waitTag(tag);compose.onNodeWithTag(tag).performScrollTo().performClick()}
 private fun field(name:String,value:String){val tag="finance-field-"+name;waitTag(tag);val node=compose.onNodeWithTag(tag);node.performScrollTo();node.performTextClearance();node.performTextInput(value)}
 private fun visible(text:String){try{compose.waitUntil(45000){compose.onAllNodesWithText(text,substring=false).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("Expected text "+text,e)}}
 private fun login(phone:String):String=(api.call("login",JSONObject().put("phone",phone).put("password","Cotiz-fixture-only-123!").put("device_id",UUID.randomUUID().toString()).put("device_label","Fixture native finance")) as JSONObject).getString("access_token")
 private fun args()=JSONObject().put("group_id",group).put("cycle_id",cycle)
 @Test fun realNativeDeclarationThenIndependentConfirmationAndReconciliation(){
  visible("Connexion");compose.onAllNodes(hasSetTextAction())[0].performScrollTo().performTextInput("+237000000211");compose.onAllNodes(hasSetTextAction())[1].performScrollTo().performTextInput("Cotiz-fixture-only-123!");compose.onNodeWithText("Se connecter",substring=false).performScrollTo().performClick()
  visible("Identité contrôlée, sans garantie financière");compose.onNodeWithText("Finance",substring=false).performScrollTo().performClick()
  clickTag("finance-group-"+group);clickTag("finance-cycle-"+cycle);clickTag("finance-action-b2_declare")
  field("obligation_id",obligation);field("amount_xaf","200");field("method","cash");field("reference","NATIVE-FIXTURE-211");clickTag("finance-submit")
  val member=login("+237000000211");val manager=login("+237000000212");val controller=login("+237000000213")
  try{
   fun snapshot(t:String)=api.call("b2_snapshot",JSONObject().put("group_id",group),t) as JSONObject
   var dec:String?=null
   for(i in 1..25){val ds=snapshot(member).getJSONArray("declarations");if(ds.length()==1){dec=ds.getJSONObject(0).getString("id");break};Thread.sleep(400)}
   val id=dec?:error("Native declaration not persisted")
   waitTag("finance-row-declarations-"+id);compose.onNodeWithTag("finance-row-declarations-"+id).assertTextContains("declared",substring=true)
   clickTag("finance-action-b2_proof");field("id",id);field("reason","fixture native proof");clickTag("finance-submit")
   var justified=false;for(i in 1..25){val ds=snapshot(member).getJSONArray("declarations");if(ds.getJSONObject(0).getString("state")=="justified"){justified=true;break};Thread.sleep(400)};assertTrue(justified)
   clickTag("finance-action-b2_contest");field("id",id);field("reason","fixture native dispute");clickTag("finance-submit")
   var disputed=false;for(i in 1..25){val ds=snapshot(member).getJSONArray("declarations");if(ds.getJSONObject(0).getString("state")=="contested"){disputed=true;break};Thread.sleep(400)};assertTrue(disputed)
   assertTrue(runCatching{api.call("b2_confirm",args().put("id",id).put("reason","fixture contested"),manager)}.isFailure)
   api.call("b2_contest_reopen",args().put("id",id).put("reason","fixture independent reopening"),controller)
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   compose.waitUntil(45000){compose.onAllNodes(hasTestTag("finance-row-declarations-"+id) and hasText("declared",substring=true)).fetchSemanticsNodes().isNotEmpty()}
   clickTag("finance-action-b2_proof");field("id",id);field("reason","fresh native proof");clickTag("finance-submit")
   var fresh=false;for(i in 1..25){val ds=snapshot(member).getJSONArray("declarations");if(ds.getJSONObject(0).getString("state")=="justified"){fresh=true;break};Thread.sleep(400)};assertTrue(fresh)
   assertTrue(runCatching{api.call("b2_confirm",args().put("id",id).put("reason","self confirmation"),member)}.isFailure)
   api.call("b2_confirm",args().put("id",id).put("reason","fixture independent verification"),manager)
   api.call("b2_reconcile",args().put("id",id).put("observed_xaf",200).put("reason","fixture external reconciliation"),controller)
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   compose.waitUntil(45000){compose.onAllNodes(hasTestTag("finance-row-declarations-"+id) and hasText("confirmed",substring=true)).fetchSemanticsNodes().isNotEmpty()}
   // Native UI proof: exact remaining amount, Douala day count, all three reminder stages and privacy.
   waitTag("cotiz-arrears-"+obligation)
   compose.onNodeWithTag("cotiz-arrears-"+obligation).assertTextContains("300 FCFA",substring=true).assertTextContains("3 jour(s) de retard",substring=true)
   compose.onNodeWithTag("cotiz-arrears-90000000-0000-4000-8000-000000000007").assertDoesNotExist()
   val reminders=snapshot(member).getJSONArray("reminders")
   assertEquals(3,reminders.length())
   assertEquals(setOf("overdue","due","upcoming"),(0 until reminders.length()).map{reminders.getJSONObject(it).getString("stage")}.toSet())
   for(oid in listOf(obligation,"90000000-0000-4000-8000-000000000005","90000000-0000-4000-8000-000000000006")){
    val tag="finance-reminder-"+oid
    clickTag(tag)
    compose.waitUntil(45000){compose.onAllNodes(hasTestTag(tag) and hasText("Lu",substring=false)).fetchSemanticsNodes().isNotEmpty()}
    compose.onNodeWithTag(tag).assertIsNotEnabled()
   }
   compose.onNodeWithTag("finance-reminder-90000000-0000-4000-8000-000000000007").assertDoesNotExist()
   assertTrue(runCatching{api.call("b2_reminder_read",args().put("id","90000000-0000-4000-8000-000000000007").put("stage","overdue"),member)}.isFailure)
   val receipt=api.call("b2_receipt",JSONObject().put("group_id",group).put("id",id),member) as JSONObject
   assertEquals("confirmed",receipt.getString("state"));assertEquals(200L,receipt.getLong("amount_xaf"));assertFalse(receipt.getBoolean("custody"));assertEquals("XAF",receipt.getString("currency"));assertTrue(receipt.getString("due").matches(Regex("\\d{4}-\\d{2}-\\d{2}")));assertTrue(cotizReceiptLines(receipt).any{it=="currency : XAF"});assertTrue(cotizReceiptLines(receipt).any{it=="due : "+receipt.getString("due")})
   // Settle the remaining balance in the real native UI, then independently reverse it.
   clickTag("finance-action-b2_declare");field("obligation_id",obligation);field("amount_xaf","300");field("method","cash");field("reference","NATIVE-FIXTURE-SETTLE");clickTag("finance-submit")
   var settlement:String?=null
   for(i in 1..25){val ds=snapshot(member).getJSONArray("declarations");for(j in 0 until ds.length()){val d=ds.getJSONObject(j);if(d.getLong("amount_xaf")==300L)settlement=d.getString("id")};if(settlement!=null)break;Thread.sleep(400)}
   val sid=settlement?:error("Settlement not persisted")
   clickTag("finance-action-b2_proof");field("id",sid);field("reason","fixture native settlement");clickTag("finance-submit")
   var ready=false;for(i in 1..25){val ds=snapshot(member).getJSONArray("declarations");if((0 until ds.length()).any{ds.getJSONObject(it).getString("id")==sid&&ds.getJSONObject(it).getString("state")=="justified"}){ready=true;break};Thread.sleep(400)};assertTrue(ready)
   api.call("b2_confirm",args().put("id",sid).put("reason","fixture settlement"),manager)
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   compose.waitUntil(45000){compose.onAllNodesWithTag("cotiz-arrears-"+obligation).fetchSemanticsNodes().isEmpty()&&compose.onAllNodesWithTag("finance-reminder-"+obligation).fetchSemanticsNodes().isEmpty()}
   assertTrue(runCatching{api.call("b2_reminder_read",args().put("id",obligation).put("stage","overdue"),member)}.isFailure)
   assertTrue(runCatching{api.call("b2_reverse",args().put("id",sid).put("reason","self reversal"),manager)}.isFailure)
   api.call("b2_reverse",args().put("id",sid).put("reason","fixture independent reversal"),controller)
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   waitTag("cotiz-arrears-"+obligation);compose.onNodeWithTag("cotiz-arrears-"+obligation).assertTextContains("300 FCFA",substring=true)
   waitTag("finance-reminder-"+obligation);compose.onNodeWithTag("finance-reminder-"+obligation).assertIsEnabled()
   clickTag("finance-reminder-"+obligation)
   compose.waitUntil(45000){compose.onAllNodes(hasTestTag("finance-reminder-"+obligation) and hasText("Lu",substring=false)).fetchSemanticsNodes().isNotEmpty()}
   compose.onNodeWithTag("finance-reminder-"+obligation).assertIsNotEnabled()
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   compose.waitUntil(45000){compose.onAllNodes(hasTestTag("finance-reminder-"+obligation) and hasText("Lu",substring=false)).fetchSemanticsNodes().isNotEmpty()}
   assertTrue(runCatching{api.call("b2_reminder_read",args().put("id",obligation).put("stage","due"),member)}.isFailure)
   val turn="90000000-0000-4000-8000-000000000004"
   val due=java.time.LocalDate.now(java.time.ZoneId.of("Africa/Douala")).plusDays(7).toString()
   clickTag("finance-action-b2_turn_defer_request");field("id",turn);field("due",due);field("reason","fixture native unavailable");clickTag("finance-submit")
   var pending=false;for(i in 1..25){val t=snapshot(member).getJSONArray("turns").getJSONObject(0);if(t.optString("deferral_state")=="pending"){pending=true;break};Thread.sleep(400)};assertTrue(pending)
   assertTrue(runCatching{api.call("b2_turn_remit",args().put("id",turn).put("reason","fixture premature"),controller)}.isFailure)
   api.call("b2_turn_defer_review",args().put("id",turn).put("state","approved").put("reason","fixture independent approval"),controller)
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   visible("Report: "+due+" · Approuvé")
  }finally{for(token in listOf(member,manager,controller))api.call("logout",token=token)}
  compose.onNodeWithText("Se déconnecter",substring=false).performScrollTo().performClick();visible("Connexion")
 }
}
