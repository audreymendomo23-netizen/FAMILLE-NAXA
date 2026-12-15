package cm.naxa.bootik

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.ByteArrayOutputStream
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class BootikLogisticsPanelTest {
 @get:Rule val rule=createComposeRule()
 private val order=UUID.randomUUID().toString()
 private val site=UUID.randomUUID().toString()
 private val activity=UUID.randomUUID().toString()
 private val event=UUID.randomUUID().toString()
 private val session=BootikSession("disposable",UUID.randomUUID().toString(),UUID.randomUUID().toString(),"promoteur",listOf(BootikSite(site,"Test")),Long.MAX_VALUE)
 private fun document(kind:String)=JSONObject().put("order_id",order).put("document_type",kind).put("document_no",UUID.randomUUID().toString())
  .put("issued_at","2026-12-20T12:00:00Z").put("fiscal",false).put("item","Carton").put("unit","unit").put("quantity","2")
  .put("lines",JSONArray().put(JSONObject().put("item","Carton").put("unit","unit").put("quantity","2")))
  .put("issuer_header",JSONObject().put("display_name","Organisation témoin").put("purchase_order_label","bon_achat"))
 private fun api(operation:(JSONObject)->JSONObject)=BootikApi("https://unused.invalid",fixtureRequest={path,body,token->
  assertEquals("operation",path);assertEquals(session.token,token);assertEquals(site,body.getString("site_id"))
  assertEquals("network-delivery-document",body.getString("action"))
  val p=body.getJSONObject("payload");assertEquals(activity,p.getString("activity_id"))
  JSONObject().put("app_id","BOOTIK").put("organization_id",session.organization).put("member_id",session.member)
   .put("site_id",site).put("action","network-delivery-document").put("state","acknowledged").put("result",operation(p))
 })
 private fun tap(tag:String){
  rule.waitUntil(15000){rule.onAllNodesWithTag(tag).fetchSemanticsNodes().size==1}
  rule.onNodeWithTag(tag).performScrollTo().assertIsEnabled().performClick()
 }
 @Test fun receiveSlipIsBoundToRealEventAndRequiresConfirmation(){
  var sent=0
  var issued:JSONObject?=null
  val client=api{p->
   assertEquals(order,p.getString("order_id"))
   when(p.getString("kind")){
    "order-documents"->JSONObject().put("order_id",order).put("proof",JSONObject.NULL).put("billing",JSONObject.NULL)
     .put("logistics_documents",JSONArray().also{a->issued?.let{a.put(it)}})
     .put("logistics_events",JSONArray().put(JSONObject().put("event_id",event).put("document_type","br").put("quantity","2").put("created_at","2026-12-20")))
    "logistics-issue"->{assertEquals("br",p.getString("document_type"));assertEquals(event,p.getString("event_id"));assertNotNull(UUID.fromString(p.getString("request_id")));assertFalse(p.has("fiscal"))
     sent++;document("br").put("event_id",event).also{issued=it}}
    else->error("Unexpected gateway action")
   }
  }
  rule.setContent{BootikTheme{Column(Modifier.verticalScroll(rememberScrollState())){BootikB2bDocuments(client,session,site,activity,order,false,"delivered")}}}
  tap("bootik-logistics-load")
  tap("bootik-logistics-issue-br")
  rule.runOnIdle{assertEquals(0,sent)}
  rule.onNodeWithText("Confirmer l’émission").assertIsEnabled().performClick()
  rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-logistics-export").fetchSemanticsNodes().size==1}
  rule.onNodeWithText("Bon de réception").assertIsDisplayed()
  rule.onNodeWithText("Document non fiscal").assertIsDisplayed()
  val pdf=ByteArrayOutputStream()
  writeBootikBusinessPdf(requireNotNull(issued),pdf)
  assertTrue(pdf.size()>100)
  assertEquals("%PDF-",pdf.toByteArray().take(5).toByteArray().toString(Charsets.US_ASCII))
  rule.onNodeWithText("Fermer").performClick()
  rule.waitUntil(15000){rule.onAllNodesWithTag("bootik-logistics-open-br").fetchSemanticsNodes().size==1}
  rule.onNodeWithTag("bootik-logistics-issue-br").assertDoesNotExist()
  assertEquals(1,sent)
 }
 @Test fun commandAliasIsOneDocumentAndNotInternalAuthorization(){
  val doc=document("bc")
  val client=api{p->
   assertEquals("order-documents",p.getString("kind"))
   JSONObject().put("order_id",order).put("proof",JSONObject.NULL).put("billing",JSONObject.NULL)
    .put("logistics_documents",JSONArray().put(doc))
  }
  rule.setContent{BootikTheme{Column(Modifier.verticalScroll(rememberScrollState())){BootikB2bDocuments(client,session,site,activity,order,false,"confirmed")}}}
  tap("bootik-logistics-load")
  tap("bootik-logistics-open-bc")
  rule.onNodeWithText("Bon d’achat (commande)").assertIsDisplayed()
  rule.onNodeWithText("Fermer").performClick()
  rule.onNodeWithTag("bootik-logistics-open-ba").assertDoesNotExist()
  rule.onNodeWithTag("bootik-logistics-issue-bc").assertDoesNotExist()
  rule.onNodeWithTag("bootik-logistics-issue-ba").assertExists()
 }
 @Test fun fiscalOrForeignDocumentNeverBecomesExportable(){
  fun response(item:JSONObject)=JSONObject().put("order_id",order).put("logistics_documents",JSONArray().put(item))
  assertTrue(runCatching{bootikLogisticsDocuments(order,response(document("bc").put("fiscal",true)))}.isFailure)
  assertTrue(runCatching{bootikLogisticsDocuments(order,response(document("bc").put("order_id",UUID.randomUUID().toString())))}.isFailure)
  assertTrue(runCatching{bootikLogisticsDocuments(order,response(document("br").put("fiscal","false")))}.isFailure)
 }
}
