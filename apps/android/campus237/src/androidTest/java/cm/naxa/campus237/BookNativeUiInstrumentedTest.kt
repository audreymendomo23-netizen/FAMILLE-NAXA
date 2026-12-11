package cm.naxa.campus237
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import cm.naxa.duo.offline.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test

// Only synthetic identity and an in-memory host. No credential, network or real data.
class BookNativeUiInstrumentedTest {
 @get:Rule val rule=createAndroidComposeRule<ComponentActivity>()
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 private val scope=OutboxScope("campus237",id(1),id(2),id(3),id(4))
 private val calls=mutableListOf<Pair<String,JSONObject>>()
 private fun array(vararg rows:JSONObject)=JSONArray(rows.toList())
 private fun click(text:String,index:Int=0){rule.onAllNodesWithText(text,substring=false)[index].performScrollTo().performClick();rule.waitForIdle()}
 @Test fun bookDetailsFiltersAndSessionRevocation(){
  val sessions=MutableStateFlow<NativeWorkspaceSession?>(NativeWorkspaceSession(scope,setOf("campus.books.access"),System.currentTimeMillis()+600000))
  val host=object:BookExchangeNativeHost{
   override val session=sessions
   override suspend fun refresh(){}
   override suspend fun references(scope:OutboxScope)=emptyList<CommandV2>()
   override suspend fun send(command:CommandV2):CommandV2Receipt?=null
   override suspend fun bookRequest(scope:OutboxScope,action:String,args:JSONObject):JSONObject?{
    check(scope==this@BookNativeUiInstrumentedTest.scope);calls.add(action to JSONObject(args.toString()))
    val res=when(action){
     "catalogue"->bookArgs("yearId" to id(5),"years" to array(bookArgs("id" to id(5),"label" to "2026/2027")),"books" to array(bookArgs("id" to id(6),"title" to "Fixture maths","grade" to "4e","subject" to "math","edition" to "2026"),bookArgs("id" to id(7),"title" to "Fixture histoire","grade" to "4e","subject" to "history","edition" to "2026")),"networkAvailable" to false)
     "mine"->bookArgs(args.getString("section") to JSONArray())
     "alerts"->bookArgs("alerts" to JSONArray())
     "browse"->bookArgs("offers" to JSONArray())
     "publish"->bookArgs("offer" to args.getJSONObject("offer"))
     else->error(action)
    }
    return res.put("status",if(action=="publish")"committed" else "available").put("sessionExpiresAt",sessions.value!!.expiresAt)
   }
  }
  val vault=BookDraftVault(rule.activity);vault.clear(scope)
  try{
   rule.setContent{MaterialTheme{BookExchangeNativeScreen(host){}}};rule.waitForIdle()
   click("English")
   rule.onNodeWithText("Connected session").assertExists()
   click("Donation")
   rule.onNodeWithTag("book-offer-"+id(6)).performScrollTo().performClick()
   click("Good");rule.onNodeWithText("Damaged").performClick();rule.waitForIdle()
   rule.onNodeWithTag("book-annotated-"+id(6)).performScrollTo().performClick();rule.onNodeWithTag("book-missing-"+id(6)).performScrollTo().performClick()
   rule.onNodeWithTag("book-offer-"+id(7)).performScrollTo().performClick()
   click("Publish online")
   val lot=calls.last{it.first=="publish"}.second.getJSONObject("offer").getJSONArray("items")
   assertEquals(2,lot.length())
   assertEquals("damaged",lot.getJSONObject(0).getString("condition"));assertTrue(lot.getJSONObject(0).getBoolean("annotated"));assertTrue(lot.getJSONObject(0).getBoolean("missingPages"))
   assertEquals("good",lot.getJSONObject(1).getString("condition"));assertFalse(lot.getJSONObject(1).getBoolean("missingPages"))
   rule.onNodeWithTag("filter-subject").performScrollTo().performClick();rule.onNodeWithText("math").performClick();rule.waitForIdle()
   click("Search")
   assertEquals("math",calls.last{it.first=="browse"}.second.getString("subject"))
   rule.runOnIdle{sessions.value=null};rule.waitForIdle()
   rule.onNodeWithText("Verified session unavailable. No exchange possible.").assertExists();rule.onNodeWithText("Fixture maths",substring=true).assertDoesNotExist()
  }finally{vault.clear(scope)}
 }
 @Test fun meetingAndAppealCommands(){
  val exchange=bookArgs("id" to id(10),"exchangeSchoolId" to id(3),"version" to 1,"state" to "accepted")
  val offer=bookArgs("id" to id(11),"schoolId" to id(3),"state" to "suspended","version" to 1)
  val call:BookCall={action,args->
   calls.add(action to JSONObject(args.toString()))
   when(action){
    "meeting"->bookArgs("exchangeVersion" to 1,"canPlan" to true,"meeting" to null)
    "planMeeting"->bookArgs("status" to "committed")
    "offerModeration"->bookArgs("state" to "suspended","version" to 1,"decision" to "suspended","appeal" to null)
    "appealOffer"->bookArgs("status" to "committed")
    else->error(action)
   }
  }
  rule.setContent{MaterialTheme{val coroutine=rememberCoroutineScope();val run:BookRun={block->coroutine.launch{block()}};Column(Modifier.verticalScroll(rememberScrollState())){BookNativeMeeting(exchange,false,call,run,false){};BookNativeAppeal(offer,false,call,run,false){}}}}
  click("Meeting");click("Propose")
  val plan=calls.last{it.first=="planMeeting"}.second
  assertEquals("propose",plan.getString("meetingAction"));assertEquals(id(10),plan.getString("exchangeId"));assertTrue(plan.getLong("at")>System.currentTimeMillis())
  click("Appeal status");click("Appeal")
  assertEquals(id(11),calls.last{it.first=="appealOffer"}.second.getString("offerId"))
 }

 @Test fun directorAppealAndRevocation(){
  val sessions=MutableStateFlow<NativeWorkspaceSession?>(NativeWorkspaceSession(scope,setOf("campus.books.moderate"),System.currentTimeMillis()+600000))
  var reviewed=false
  val host=object:BookExchangeNativeHost{
   override val session=sessions
   override suspend fun refresh(){}
   override suspend fun references(scope:OutboxScope)=emptyList<CommandV2>()
   override suspend fun send(command:CommandV2):CommandV2Receipt?=null
   override suspend fun bookRequest(scope:OutboxScope,action:String,args:JSONObject):JSONObject?{
    check(scope==this@BookNativeUiInstrumentedTest.scope);calls.add(action to JSONObject(args.toString()))
    val res=when(action){
     "moderationQueue"->bookArgs("photos" to JSONArray(),"reports" to JSONArray())
     "exchangeAppealQueue"->bookArgs("appeals" to if(reviewed)JSONArray() else array(bookArgs("id" to id(20),"version" to 2,"reason" to "book_condition","transactionState" to "accepted")))
     "reviewExchangeAppeal"->{reviewed=true;bookArgs()}
     else->error(action)
    }
    return res.put("status",if(action=="reviewExchangeAppeal")"committed" else "available").put("sessionExpiresAt",sessions.value!!.expiresAt)
   }
  }
  rule.setContent{MaterialTheme{BookExchangeNativeScreen(host){}}};rule.waitForIdle();click("English")
  rule.onNodeWithTag("director-transaction-appeals").performScrollTo().performClick();rule.waitForIdle()
  click("Reopened")
  assertEquals("reopened",calls.last{it.first=="reviewExchangeAppeal"}.second.getString("outcome"))
  assertEquals(id(20),calls.last{it.first=="reviewExchangeAppeal"}.second.getString("reportId"))
  rule.runOnIdle{sessions.value=null};rule.waitForIdle()
  rule.onNodeWithTag("director-transaction-appeals").assertDoesNotExist()
 }
}
