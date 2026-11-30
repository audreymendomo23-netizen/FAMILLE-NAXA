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
   // Real native grouped declaration, computed total and two distinct obligations.
   val dueOb="90000000-0000-4000-8000-000000000005";val nextOb="90000000-0000-4000-8000-000000000006"
   clickTag("finance-action-b2_declare_grouped")
   field("allocation:"+dueOb,"10");field("allocation:"+nextOb,"20");field("method","bank");field("reference","NATIVE-FIXTURE-GROUPED");clickTag("finance-submit")
   var grouped:String?=null
   for(i in 1..25){val bs=snapshot(member).getJSONArray("payment_batches");for(j in 0 until bs.length()){val b=bs.getJSONObject(j);if(b.getLong("amount_xaf")==30L)grouped=b.getString("id")};if(grouped!=null)break;Thread.sleep(400)}
   val batch=grouped?:error("Native grouped payment not persisted")
   val ds=snapshot(member).getJSONArray("declarations");val allocations=(0 until ds.length()).map{ds.getJSONObject(it)}.filter{it.optString("batch_id")==batch}
   assertEquals(mapOf(dueOb to 10L,nextOb to 20L),allocations.associate{it.getString("obligation_id") to it.getLong("amount_xaf")})
   waitTag("finance-row-payment_batches-"+batch);compose.onNodeWithTag("finance-row-payment_batches-"+batch).assertTextContains("30 FCFA",substring=true)
   // Durable encrypted native outbox: simulate loss of the response after a real committed request, not a mock receipt.
   kotlinx.coroutines.runBlocking(kotlinx.coroutines.Dispatchers.IO){
    val memberId=JSONObject(String(android.util.Base64.decode(member.split(".")[1],android.util.Base64.URL_SAFE or android.util.Base64.NO_WRAP or android.util.Base64.NO_PADDING),Charsets.UTF_8)).getString("sub")
    val otherId=JSONObject(String(android.util.Base64.decode(controller.split(".")[1],android.util.Base64.URL_SAFE or android.util.Base64.NO_WRAP or android.util.Base64.NO_PADDING),Charsets.UTF_8)).getString("sub")
    val device=UUID.randomUUID().toString();val name="cotiz-draw-offline-fixture-"+UUID.randomUUID()
    val local=DraftSync(compose.activity.applicationContext,name)
    try{
     val payload=args().put("allocations",org.json.JSONArray().put(JSONObject().put("obligation_id",dueOb).put("amount_xaf",11)).put(JSONObject().put("obligation_id",nextOb).put("amount_xaf",12))).put("amount_xaf",23).put("method","bank").put("reference","NATIVE-FIXTURE-OFFLINE-55")
     val id=local.enqueue(memberId,device,group,"b2_declare_grouped",payload)
     assertEquals(1,local.pending(memberId,device).size);assertTrue(local.pending(otherId,device).isEmpty());assertEquals(0,local.replay(otherId,device,api,controller))
     var committed:String?=null
     assertEquals(0,local.replayWith(memberId,device){a,p,key->assertEquals(id,key);val receipt=api.call(a,p,member,key) as JSONObject;committed=receipt.getString("id");throw java.io.IOException("synthetic response loss after real commit")})
     assertEquals(1,local.pending(memberId,device).size);assertNotNull(committed)
     assertEquals(1,local.replayWith(memberId,device){a,p,key->assertEquals(id,key);val receipt=api.call(a,p,member,key) as JSONObject;assertEquals(committed,receipt.getString("id"));receipt})
     assertTrue(local.pending(memberId,device).isEmpty())
     val snap=snapshot(member);val batches=snap.getJSONArray("payment_batches");assertEquals(1,(0 until batches.length()).count{batches.getJSONObject(it).getString("id")==committed})
     val invalid=JSONObject(payload.toString()).put("amount_xaf",999);assertTrue(runCatching{local.enqueue(memberId,device,group,"b2_declare_grouped",invalid)}.isFailure)
     val blocked=JSONObject(payload.toString()).put("reference","NATIVE-FIXTURE-OFFLINE-INVALID").put("allocations",org.json.JSONArray().put(JSONObject().put("obligation_id",dueOb).put("amount_xaf",1000)).put(JSONObject().put("obligation_id",nextOb).put("amount_xaf",12))).put("amount_xaf",1012)
     val blockedId=local.enqueue(memberId,device,group,"b2_declare_grouped",blocked);assertEquals(0,local.replay(memberId,device,api,member));assertEquals(1,local.pending(memberId,device).size);local.discard(memberId,device,blockedId);assertTrue(local.pending(memberId,device).isEmpty())
    }finally{local.close();compose.activity.applicationContext.deleteDatabase(name)}
   }
   println("COTIZ_B2_NATIVE_ENCRYPTED_GROUPED_OFFLINE_LOST_ACK_REPLAY_PASS")

   // Solidarity: member creates and requests appeal through actual UI; independent examiners via real gateway.
   fun actor(token:String)=JSONObject(String(android.util.Base64.decode(token.split(".")[1],android.util.Base64.URL_SAFE or android.util.Base64.NO_WRAP or android.util.Base64.NO_PADDING),Charsets.UTF_8)).getString("sub")
   clickTag("finance-action-b2_case_create");field("kind","solidarity");field("label","Synthetic private narrative");field("amount_xaf","500");field("due",due);field("reviewer",actor(controller));field("second_reviewer",actor(manager));field("solidarity_category","other");clickTag("finance-submit")
   var caseId:String?=null
   for(i in 1..25){val cases=snapshot(member).getJSONArray("cases");if(cases.length()>0){caseId=cases.getJSONObject(0).getString("id");break};Thread.sleep(400)}
   val aid=caseId?:error("Native solidarity case not persisted")
   fun caseRow()=snapshot(member).getJSONArray("cases").getJSONObject(0)
   waitTag("finance-row-cases-"+aid);compose.onNodeWithTag("finance-row-cases-"+aid).assertTextContains("Demande confidentielle",substring=true)
   assertFalse(caseRow().toString().contains("Synthetic private narrative"))
   clickTag("finance-action-b2_case_submit");field("id",aid);clickTag("finance-submit")
   var submitted=false;for(i in 1..25){if(caseRow().getString("state")=="submitted"){submitted=true;break};Thread.sleep(400)};assertTrue(submitted)
   api.call("b2_case_review",args().put("id",aid).put("state","recorded").put("amount_xaf",300),controller)
   api.call("b2_case_review",args().put("id",aid).put("state","recorded").put("amount_xaf",200),manager)
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   compose.waitUntil(45000){compose.onAllNodes(hasTestTag("finance-row-cases-"+aid) and hasText("disputed",substring=true)).fetchSemanticsNodes().isNotEmpty()}
   clickTag("finance-action-b2_solidarity_appeal");field("id",aid);clickTag("finance-submit")
   var appealed=false;for(i in 1..25){if(!caseRow().isNull("appeal_at")){appealed=true;break};Thread.sleep(400)};assertTrue(appealed)
   waitTag("finance-appeal-"+aid);compose.onNodeWithTag("finance-appeal-"+aid).assertTextEquals("Recours en attente")
   api.call("b2_solidarity_appeal_review",args().put("id",aid).put("amount_xaf",100),controller)
   api.call("b2_solidarity_appeal_review",args().put("id",aid).put("amount_xaf",150),manager)
   compose.onNodeWithText("Actualiser",substring=false).performScrollTo().performClick()
   compose.waitUntil(45000){compose.onAllNodes(hasTestTag("finance-appeal-"+aid) and hasText("Désaccord persistant — aucune remise autorisée",substring=false)).fetchSemanticsNodes().isNotEmpty()}
   assertTrue(runCatching{api.call("b2_case_close",args().put("id",aid),member)}.isFailure)
   assertTrue(runCatching{api.call("b2_solidarity_remit",args().put("id",aid).put("amount_xaf",100),controller)}.isFailure)
   assertEquals("disputed",caseRow().getString("state"));assertTrue(caseRow().isNull("appeal_resolved_at"))
  }finally{for(token in listOf(member,manager,controller))api.call("logout",token=token)}
  compose.onNodeWithText("Se déconnecter",substring=false).performScrollTo().performClick();visible("Connexion")
 }
}
