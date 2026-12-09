package cm.naxa.zipple
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.platform.app.InstrumentationRegistry
import android.graphics.Bitmap
import java.io.File
import org.junit.Rule
import org.junit.runner.RunWith
import org.junit.Test
import org.junit.Assert.*
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class ZippleDemoGuestInstrumentedTest {
 private val auth="https://127.0.0.1:1/zipple-n1"
 private val business="https://127.0.0.1:1/zipple-business"
 private fun login(id:String):Session{
  val j=ZippleManualFixture.request(auth,"login",JSONObject().put("identifier","demo-"+id).put("password","123456"),null)
  val a=j.getJSONArray("sites");val sites=(0 until a.length()).map{a.getJSONObject(it).let{x->Site(x.getString("id"),x.getString("name"))}}
  return Session(j.getString("access_token"),j.getString("member_id"),j.getString("organization_id"),"Démo",j.getString("role"),sites,j.getLong("expires_at"))
 }
 private fun call(s:Session,action:String,body:JSONObject=JSONObject()):Any?=ZippleManualFixture.request(business,action,body.put("site_id",s.sites.first().id),s.token).opt("data")
 private fun lines(space:String):JSONArray{val row=ZippleManualFixture.guestMenu(space).getJSONObject(0);return JSONArray().put(JSONObject().put("item_id",row.getString("id")).put("qty",1).put("choice",row.getJSONArray("options").getString(0)))}
 private fun advance(s:Session,o:JSONObject,next:String){val item=o.getJSONArray("lines").getJSONObject(0).getString("item_id");call(s,"line_advance",JSONObject().put("order_id",o.getString("id")).put("item_id",item).put("next",next))}
 @Test fun fullGuestStaffCashCycleAndModes(){
  for(space in listOf("restaurant","snack_bar")){
   val prefix=if(space=="restaurant")"r" else "s"
   val owner=login("$prefix-promoteur");val server=login("$prefix-serveur");val station=login(if(space=="restaurant")"r-cuisine" else "s-bar");val cash=login("$prefix-caisse")
   val site=cash.sites.first().id
   val c=call(cash,"cash_open",JSONObject().put("opening_xaf",0)) as JSONObject
   for(mode in listOf("M1","M2","M3")){
    assertEquals(mode,ZippleManualFixture.guestMode(space,"A",mode))
    assertTrue(runCatching{ZippleManualFixture.guestMode(space,"B",if(mode=="M1")"M2" else "M1")}.isFailure)
    val key=UUID.randomUUID().toString();val before=ZippleManualFixture.guestMenu(space).getJSONObject(0).getInt("available_qty")
    val a=ZippleManualFixture.guestOrder(space,"A",key,lines(space))
    assertEquals(a.getString("id"),ZippleManualFixture.guestOrder(space,"A",key,lines(space)).getString("id"))
    assertEquals(before-1,ZippleManualFixture.guestMenu(space).getJSONObject(0).getInt("available_qty"))
    val changed=lines(space);changed.getJSONObject(0).put("qty",2)
    assertTrue(runCatching{ZippleManualFixture.guestOrder(space,"A",key,changed)}.isFailure)
    val b=if(mode=="M3"){assertFalse(ZippleManualFixture.guestState(space,"B").getBoolean("can_order"));assertTrue(runCatching{ZippleManualFixture.guestOrder(space,"B",UUID.randomUUID().toString(),lines(space))}.isFailure);null}else ZippleManualFixture.guestOrder(space,"B",UUID.randomUUID().toString(),lines(space))
    val all=listOfNotNull(a,b)
    if(mode=="M1"){
     assertEquals(1,ZippleManualFixture.guestState(space,"A").getJSONArray("orders").length())
     assertEquals(1,ZippleManualFixture.guestState(space,"B").getJSONArray("orders").length())
     assertEquals(all.sumOf{it.getLong("total_xaf")},ZippleManualFixture.guestState(space,"A").getLong("total_xaf"))
    }
    assertTrue((call(server,"snapshot") as JSONObject).getJSONArray("orders").length()>=all.size)
    all.forEach{o->advance(station,o,"preparing");advance(station,o,"ready");advance(server,o,"served")}
    val total=all.sumOf{it.getLong("total_xaf")}
    when(mode){
     "M2"->{
      assertEquals(a.getLong("total_xaf"),ZippleManualFixture.guestState(space,"A").getLong("total_xaf"))
      assertEquals(b!!.getLong("total_xaf"),ZippleManualFixture.guestState(space,"B").getLong("total_xaf"))
      all.forEach{o->call(cash,"cash_record",JSONObject().put("cash_id",c.getString("id")).put("order_id",o.getString("id")).put("request_id",UUID.randomUUID().toString()).put("method","cash").put("amount_xaf",o.getLong("total_xaf")))}
     }
     else->{
      assertEquals(total,ZippleManualFixture.demoGroupBill(cash,site).getLong("amount_xaf"))
      assertTrue(runCatching{ZippleManualFixture.demoGroupPay(server,site,"cash",total,"")}.isFailure)
      assertTrue(runCatching{ZippleManualFixture.demoGroupPay(cash,site,"cash",total+1,"")}.isFailure)
      ZippleManualFixture.demoGroupPay(cash,site,"cash",total,"")
      assertTrue(runCatching{ZippleManualFixture.demoGroupPay(cash,site,"cash",total,"")}.isFailure)
     }
    }
    val view=ZippleManualFixture.guestState(space,"A");assertEquals(view.getLong("total_xaf"),view.getLong("paid_xaf"))
    if(mode=="M3")assertEquals(0L,ZippleManualFixture.guestState(space,"B").getLong("total_xaf"))
    ZippleManualFixture.guestReset(space)
   }
  }
 }
}


/** Exercises the actual installable ALPHA activity, not just the local fixture. */
@RunWith(AndroidJUnit4::class)
class ZippleDemoVisualInstrumentedTest {
 @get:Rule val compose = createAndroidComposeRule<MainActivity>()

 private fun proof(name:String){
  compose.waitForIdle()
  val inst=InstrumentationRegistry.getInstrumentation()
  val bitmap=requireNotNull(inst.uiAutomation.takeScreenshot()) { "Screenshot unavailable: $name" }
  try {
   File(inst.targetContext.filesDir,"zipple-proof-$name.png").outputStream().use {
    check(bitmap.compress(Bitmap.CompressFormat.PNG,100,it))
   }
  } finally { bitmap.recycle() }
 }

 @Test fun realLoginAndBothGuestDestinations(){
  compose.waitUntil(10000){compose.onAllNodesWithText("Client Restaurant-Bar").fetchSemanticsNodes().isNotEmpty()}
  compose.onNodeWithContentDescription("ZIPPLE").assertExists()
  compose.onNodeWithText("Client Restaurant-Bar").performScrollTo().assertIsDisplayed()
  proof("login")
  compose.onNodeWithText("Client Restaurant-Bar").performClick()
  compose.onNodeWithText("Restaurant-Bar").assertIsDisplayed()
  compose.onNodeWithText("À la carte").performScrollTo().assertIsDisplayed()
  compose.onNodeWithContentDescription("Poulet braisé").performScrollTo().assertIsDisplayed()
  proof("restaurant")
  compose.onNodeWithText("Simuler la validation par le personnel").performScrollTo().performClick()
  compose.onNodeWithText("Ensemble — addition commune").performScrollTo().performClick()
  compose.onAllNodesWithText("+")[0].performScrollTo().assertIsEnabled().performClick()
  compose.onNodeWithText("Client B").performClick()
  compose.onNodeWithText("Panier").performClick()
  compose.onNodeWithText("Votre panier est vide.").assertIsDisplayed()
  compose.onNodeWithText("Client A").performClick()
  compose.onNodeWithText("Panier").performClick()
  compose.onNodeWithText("Votre panier").assertIsDisplayed()
  compose.onNodeWithText("Poulet braisé × 1",substring=true).assertIsDisplayed()
  compose.onNodeWithText("Suivi").performClick()
  compose.onNodeWithText("Suivi des commandes").assertIsDisplayed()
  compose.onNodeWithText("Addition").performClick()
  compose.onNodeWithText("Votre addition").assertIsDisplayed()
  compose.onNodeWithText("Retour").performClick()
  compose.onNodeWithText("Client Snack-Bar").performScrollTo().performClick()
  compose.onNodeWithText("Snack-Bar").assertIsDisplayed()
  compose.onNodeWithText("Omelette").performScrollTo().assertIsDisplayed()
  compose.onNodeWithContentDescription("Omelette").performScrollTo().assertIsDisplayed()
  proof("snack")
  compose.onNodeWithText("Retour").performClick()
  compose.onNodeWithText("Choisissez votre activité").performScrollTo().assertIsDisplayed()
 }
}
