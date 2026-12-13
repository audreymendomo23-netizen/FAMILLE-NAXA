package cm.naxa.bootik

import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import cm.naxa.bootik.data.BootikLocalDatabase
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.IOException
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class BootikCashRecoveryInstrumentedTest {
 private val context=InstrumentationRegistry.getInstrumentation().targetContext
 private val session=BootikSession("synthetic","member","org","staff",listOf(BootikSite("site","Site"),BootikSite("elsewhere","Other")),Long.MAX_VALUE,scopeStamp="a".repeat(32))
 private val first="00000000-0000-4000-8000-000000000001"
 private val second="00000000-0000-4000-8000-000000000002"
 private fun order(id:String)=JSONObject().put("kind","checkout").put("request_id",id).put("session_id","synthetic-session").put("tender_fcfa",1000)
 private fun receipt(id:String,site:String="site")=JSONObject().put("app_id","BOOTIK").put("organization_id","org").put("member_id","member").put("site_id",site).put("action","cash-action").put("state","acknowledged").put("result",JSONObject().put("checkout_id",id))
 private inline fun <T> BootikLocalDatabase.withDb(block:(BootikLocalDatabase)->T):T=try{block(this)}finally{close()}

 @Test fun committedResponseLossThenReopenedDbReplaysExactlyOnce()=runBlocking {
  val name="cash-recovery-${UUID.randomUUID()}.db"
  fun open()=Room.databaseBuilder(context,BootikLocalDatabase::class.java,name).build()
  val issued=mutableMapOf<String,JSONObject>()
  var stock=10
  fun server(p:JSONObject):JSONObject=issued.getOrPut(p.getString("request_id")){stock--;receipt(p.getString("request_id"))}
  try{
   open().withDb{db->
    val dropped=runCatching{BootikCashRecovery.submit(db.scoped(),session,"site",order(first)){body->
     assertEquals(first,db.scoped().events("org","member","site").single().eventId)
     server(body);throw IOException("response dropped after commit")
    }}
    assertEquals("CASH_RECOVERY_PENDING",dropped.exceptionOrNull()?.message);assertEquals(9,stock)
   }
   open().withDb{db->
    val dao=db.scoped()
    assertEquals("queued",dao.events("org","member","site").single().state)
    assertTrue(dao.events("org","member","elsewhere").isEmpty())
    assertTrue(dao.events("org","other-member","site").isEmpty())
    assertTrue(dao.events("other-org","member","site").isEmpty())
    val blocked=runCatching{BootikCashRecovery.submit(dao,session,"site",order(second)){fail("new checkout must not be sent while outcome unknown");JSONObject()}}
    assertEquals("CASH_RECOVERY_PENDING",blocked.exceptionOrNull()?.message)
    val recovered=BootikCashRecovery.submit(dao,session,"site",order(first)){server(it)}
    assertEquals(first,recovered.getString("checkout_id"));assertEquals(9,stock)
    assertEquals("acknowledged",dao.events("org","member","site").single().state)
    val distinct=BootikCashRecovery.submit(dao,session,"site",order(second)){server(it)}
    assertEquals(second,distinct.getString("checkout_id"));assertEquals(8,stock)
    assertEquals(setOf(first,second),issued.keys)
   }
  }finally{context.deleteDatabase(name)}
  Unit
 }

 @Test fun cancellationAndForeignReceiptCannotAcknowledgeSale()=runBlocking {
  Room.inMemoryDatabaseBuilder(context,BootikLocalDatabase::class.java).build().withDb{db->
   val dao=db.scoped()
   val cancelled=runCatching{BootikCashRecovery.submit(dao,session,"site",order(first)){throw CancellationException("synthetic")}}
   assertTrue(cancelled.exceptionOrNull() is CancellationException)
   assertEquals("queued",dao.events("org","member","site").single().state)
   val wrong=runCatching{BootikCashRecovery.submit(dao,session,"site",order(first)){receipt(first,"elsewhere")}}
   assertEquals("CASH_RECOVERY_PENDING",wrong.exceptionOrNull()?.message)
   assertEquals("queued",dao.events("org","member","site").single().state)
  }
 }
 @Test fun mixedAndCreditNeverEnterTheCashJournal()=runBlocking {
  Room.inMemoryDatabaseBuilder(context,BootikLocalDatabase::class.java).build().withDb{db->
   val dao=db.scoped()
   val mixed=order(first).put("payments",org.json.JSONArray().put(JSONObject().put("method","orange_money")))
   val credit=order(second).put("credit_due_date","2027-01-01")
   for(payload in listOf(mixed,credit)){
    val offline=BootikApi("",offlineDao=dao,networkAvailable={false})
    val online=BootikApi("",offlineDao=dao,networkAvailable={true})
    assertEquals("Connexion nécessaire",runCatching{offline.operation(session,"site","cash-action",payload)}.exceptionOrNull()?.message)
    assertEquals("API BOOTIK non configurée",runCatching{online.operation(session,"site","cash-action",payload)}.exceptionOrNull()?.message)
    assertTrue(dao.events("org","member","site").isEmpty())
   }
  }
 }

}
