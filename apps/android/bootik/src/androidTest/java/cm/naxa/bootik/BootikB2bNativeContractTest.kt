package cm.naxa.bootik

import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class BootikB2bNativeContractTest {
 @Test fun routeProofAndInternalDocumentUseNativeAuthorizedOperation()=runBlocking {
  fun id()=UUID.randomUUID().toString()
  val site=id(); val activity=id(); val route=id(); val order=id(); val driver=id()
  val session=BootikSession("disposable-fixture",id(),id(),"promoteur",listOf(BootikSite(site,"B2B test")),Long.MAX_VALUE)
  val actions=mutableListOf<String>(); var invalidEnvelope=false
  val api=BootikApi("https://bootik-fixture.invalid",fixtureRequest={path,body,token->
   assertEquals("operation",path); assertEquals(session.token,token); assertEquals("BOOTIK",body.getString("app_id"))
   assertEquals(site,body.getString("site_id")); assertEquals("network-delivery-document",body.getString("action"))
   val data=body.getJSONObject("payload");assertEquals(activity,data.getString("activity_id"))
   val kind=data.getString("kind");actions.add(kind)
   val result=when(kind){
    "route-create"->{assertEquals(route,data.getString("route_id")); assertEquals(driver,data.getString("driver_id")); JSONObject().put("route_id",route)}
    "proof-register"->{assertEquals(order,data.getString("order_id")); assertEquals("2",data.getString("received_quantity")); JSONObject().put("proof_registered",true)}
    "order-documents"->JSONObject().put("order_id",order).put("proof",JSONObject().put("received_quantity","2")).put("billing",JSONObject().put("order_id",order).put("currency","XAF").put("fiscal",false).put("net_amount_fcfa","570").put("document_no","1"))
    "document-issue"->{assertEquals(order,data.getString("order_id")); JSONObject().put("fiscal",false).put("net_amount_fcfa","570")}
    else->error("Unexpected action")
   }
   JSONObject().put("app_id","BOOTIK").put("organization_id",session.organization).put("member_id",if(invalidEnvelope)id() else session.member)
    .put("site_id",site).put("action","network-delivery-document").put("state","acknowledged").put("result",result)
  })
  val fields=JSONObject().put("route_id",route).put("driver_id",driver)
  assertEquals(route,api.networkDeliveryDocument(session,site,activity,"route-create",fields).getString("route_id"))
  assertFalse(fields.has("kind"));assertFalse(fields.has("activity_id"))
  assertTrue(api.networkDeliveryDocument(session,site,activity,"proof-register",JSONObject().put("order_id",order).put("received_quantity","2")).getBoolean("proof_registered"))
  val bill=api.networkDeliveryDocument(session,site,activity,"document-issue",JSONObject().put("order_id",order))
  assertFalse(bill.getBoolean("fiscal"));assertEquals("570",bill.getString("net_amount_fcfa"))
  assertTrue(runCatching{api.networkDeliveryDocument(session,site,activity,"document-issue",JSONObject().put("fiscal",true))}.isFailure)
  assertTrue(runCatching{api.networkDeliveryDocument(session,id(),activity,"route-create",fields)}.isFailure)
  assertEquals(listOf("route-create","proof-register","document-issue"),actions)
  val read=api.networkDeliveryDocument(session,site,activity,"order-documents",JSONObject().put("order_id",order))
  assertEquals(BootikDeliveryDocuments("2","1","570"),deliveryDocuments(order,read))
  assertEquals(BootikDeliveryDocuments(null,null,null),deliveryDocuments(order,JSONObject().put("order_id",order).put("proof",JSONObject.NULL).put("billing",JSONObject.NULL)))
  assertTrue(runCatching{deliveryDocuments(id(),read)}.isFailure)
  invalidEnvelope=true
  assertTrue(runCatching{api.networkDeliveryDocument(session,site,activity,"route-create",fields)}.isFailure)
 }
}
