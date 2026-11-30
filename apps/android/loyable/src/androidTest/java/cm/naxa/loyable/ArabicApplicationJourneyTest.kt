package cm.naxa.loyable
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class ArabicApplicationJourneyTest{
 @get:Rule val rule=createAndroidComposeRule<ComponentActivity>()
 @Test fun maintenanceQuoteReview(){
  val id="fixture-request";val q=JSONObject("""{"id":"fixture-quote","version":1,"amount":10000,"state":"submitted","valid_until":"2027-12-01","detail":{"diagnosis":"Diagnostic fixture","scope":"Remplacement vanne","duration":"1 jour","warranty":"30 jours","lines":[{"label":"Vanne","quantity":2,"unit_price":2500}]}}""")
  var decision:JSONObject?=null
  rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){MaintenanceReviewBody("owner","fr",id){op,p->
    assertEquals(id,p.getString("request_id"))
    when(op){"n6_maintenance_quote_list"->JSONObject().put("rows",org.json.JSONArray().put(q));"n6_maintenance_quality"->JSONObject("""{"requests":1,"closed":0,"reworked":0,"triage_samples":1,"closure_samples":0,"avg_triage_hours":2}""");"n6_maintenance_quote_decide"->{assertEquals("fixture-quote",p.getString("quote_id"));assertEquals("approved",p.getString("decision"));assertTrue(p.getBoolean("confirmed"));assertTrue(p.getString("event_id").isNotBlank());decision=p;q.put("state","approved").put("transmission","queued");JSONObject().put("state","approved").put("transmission","queued")};else->error("unexpected operation")}
  }}}}
  rule.onNodeWithText("Actualiser les devis").performClick()
  rule.waitUntil(10000){rule.onAllNodesWithText("Diagnostic fixture").fetchSemanticsNodes().isNotEmpty()}
  rule.onNodeWithText("Vanne · 2 × 2500 FCFA").assertExists()
  rule.onNodeWithText("Indicateurs du site").performClick()
  rule.waitUntil(10000){rule.onAllNodesWithText("Demandes: 1",substring=true).fetchSemanticsNodes().isNotEmpty()}
  rule.onNodeWithText("Décision").performScrollTo().performClick()
  rule.onNodeWithText("Approuver").performScrollTo().performClick()
  rule.onNode(hasSetTextAction() and hasText("Motif")).performScrollTo().performTextInput("Validation fixture")
  rule.onNodeWithText("Confirmer").performScrollTo().performClick()
  rule.waitUntil(10000){rule.onAllNodesWithText("Transmission en attente").fetchSemanticsNodes().isNotEmpty()}
  rule.runOnIdle{assertEquals("Validation fixture",decision?.getString("reason"));assertEquals("queued",q.getString("transmission"))}
 }
 @Test fun marketplaceArabicAndFaq(){
  val api=LoyableAuth(rule.activity)
  rule.setContent{MaterialTheme{CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl){Column(Modifier.verticalScroll(rememberScrollState())){B5PublicMarketplace(api,"ar");LoyableFaq("ar")}}}}
  rule.onNodeWithText("سوق العقارات",true).performClick()
  rule.onNodeWithTag("b5-field-city").assertExists().performScrollTo().performTextInput("Douala")
  rule.onNodeWithTag("b5-field-city").assertTextContains("Douala")
  rule.onNodeWithText("بحث / تحديث",true).assertExists()
  rule.onNodeWithText("الأسئلة الشائعة",true).performScrollTo().performClick()
  rule.onNodeWithText("كيف أدخل إلى حسابي؟",true).performScrollTo().performClick()
  rule.onNodeWithText("استخدم معرّف LOYABLE واطلب استعادة الوصول عند الحاجة.",true).assertExists()
 }
}
