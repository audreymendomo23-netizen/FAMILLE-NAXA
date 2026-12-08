package cm.naxa.bootik

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Test
import org.junit.Assert.*
import org.junit.runner.RunWith
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class BootikConsignmentRecoveryTest {
 @Test fun journalSurvivesRecreationAndIsolatesActivityAndMember(){
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  fun id()=UUID.randomUUID().toString()
  val site=id();val activity=id()
  val session=BootikSession("fixture",id(),id(),"promoteur",listOf(BootikSite(site,"Test")),Long.MAX_VALUE,scopeStamp="a".repeat(32))
  val payload=JSONObject().put("kind","consign-request").put("link_id",id()).put("balance_id",id()).put("quantity","4")
  val journal=ConsignJournal(context,session,site,activity)
  val request=journal.reserve(payload)
  try {
   val recreated=ConsignJournal(context,session,site,activity)
   assertEquals(request,recreated.reserve(payload))
   assertTrue(runCatching{recreated.reserve(JSONObject(payload.toString()).put("quantity","5"))}.isFailure)
   assertNull(ConsignJournal(context,session.copy(member=id()),site,activity).read())
   assertNull(ConsignJournal(context,session.copy(scopeStamp="b".repeat(32)),site,activity).read())
   assertNull(ConsignJournal(context,session,site,id()).read())
   val receipt=JSONObject().put("id",request).put("state","requested").put("quantity",4).put("shipped",0).put("received",0).put("damaged",0).put("in_transit",0).put("financial_effect",false)
   assertEquals("Demandé",validateConsignReceipt(receipt))
   assertTrue(runCatching{validateConsignReceipt(JSONObject(receipt.toString()).put("financial_effect",true))}.isFailure)
   assertTrue(runCatching{validateConsignReceipt(JSONObject(receipt.toString()).put("received",1))}.isFailure)
  }finally{journal.clear(request)}
  assertNull(journal.read())
 }
}
