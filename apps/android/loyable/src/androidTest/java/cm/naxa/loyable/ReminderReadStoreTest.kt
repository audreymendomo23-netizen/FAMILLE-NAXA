package cm.naxa.loyable
import androidx.room.Room
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class ReminderReadStoreTest{
 @Test fun persistentScopeReplayAndInvalidReceipt()=runBlocking{
  val db=Room.inMemoryDatabaseBuilder(InstrumentationRegistry.getInstrumentation().targetContext,ReminderReadStore::class.java).build()
  try{
   val dao=db.events()
   val s=NativeSession("member","org","owner",Long.MAX_VALUE,"fixture",null,"device",false,true,true,true)
   val a=ReminderReadEvent(s.org,s.member,s.device,"2026-11-30T08:00:00Z")
   val other=a.copy(org="other")
   assertTrue(dao.enqueue(a)>0)
   assertEquals(-1L,dao.enqueue(a.copy(eventId="different")))
   dao.enqueue(other)
   assertEquals(listOf(a),dao.pending(s.org,s.member,s.device))
   assertEquals(0 to 0,flushReminderReads(dao,s,{true}){throw java.io.IOException("offline")})
   assertEquals(listOf(a),dao.pending(s.org,s.member,s.device))
   fun receipt(e:ReminderReadEvent)=JSONObject().put("app_id","LOYABLE").put("event_id",e.eventId).put("organization_id",e.org).put("member_id",e.member).put("device_id",e.device).put("state","acknowledged")
   try{flushReminderReads(dao,s,{true}){receipt(it).put("device_id","foreign")};fail("wrong device accepted")}catch(_:IllegalArgumentException){}
   assertEquals(listOf(a),dao.pending(s.org,s.member,s.device))
   assertEquals(0 to 0,flushReminderReads(dao,s,{false}){error("must not send")})
   assertEquals(1 to 0,flushReminderReads(dao,s,{true}){receipt(it)})
   assertTrue(dao.pending(s.org,s.member,s.device).isEmpty())
   assertEquals(listOf(other),dao.pending("other",s.member,s.device))
  }finally{db.close()}
 }
}
