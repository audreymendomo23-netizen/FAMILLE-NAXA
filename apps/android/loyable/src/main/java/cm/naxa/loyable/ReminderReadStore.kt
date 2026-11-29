package cm.naxa.loyable

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import org.json.JSONObject
import java.util.UUID

// Room donor pattern NAXA SERVICES, scope/receipt discipline ZIPPLE. Separate DB:
// never migrate ambiguous legacy events into an authenticated queue.
@Entity(tableName="reminder_reads",primaryKeys=["org","member","device","deadline"])
internal data class ReminderReadEvent(val org:String,val member:String,val device:String,val deadline:String,val eventId:String=UUID.randomUUID().toString(),val createdAt:Long=System.currentTimeMillis())
@Dao internal interface ReminderReadDao{
 @Insert(onConflict=OnConflictStrategy.IGNORE) suspend fun enqueue(e:ReminderReadEvent):Long
 @Query("SELECT * FROM reminder_reads WHERE org=:org AND member=:member AND device=:device ORDER BY createdAt,eventId")
 suspend fun pending(org:String,member:String,device:String):List<ReminderReadEvent>
 @Query("DELETE FROM reminder_reads WHERE org=:org AND member=:member AND device=:device AND deadline=:deadline AND eventId=:eventId")
 suspend fun remove(org:String,member:String,device:String,deadline:String,eventId:String):Int
}
@Database(entities=[ReminderReadEvent::class],version=1,exportSchema=false)
internal abstract class ReminderReadStore:RoomDatabase(){
 abstract fun events():ReminderReadDao
 companion object{
  @Volatile private var instance:ReminderReadStore?=null
  fun open(context:Context):ReminderReadStore=instance?:synchronized(this){instance?:Room.databaseBuilder(context.applicationContext,ReminderReadStore::class.java,"loyable-reminder-reads-v1").build().also{instance=it}}
 }
}
internal fun reminderReceipt(e:ReminderReadEvent,r:JSONObject):String{
 require(r.optString("app_id")=="LOYABLE"&&r.optString("organization_id")==e.org&&r.optString("member_id")==e.member&&r.optString("device_id")==e.device&&r.optString("event_id")==e.eventId)
 return r.getString("state").also{require(it in setOf("acknowledged","rejected","conflict"))}
}
internal suspend fun flushReminderReads(dao:ReminderReadDao,s:NativeSession,authorized:()->Boolean,send:suspend(ReminderReadEvent)->JSONObject):Pair<Int,Int>{
 var ack=0;var rejected=0
 for(e in dao.pending(s.org,s.member,s.device)){
  currentCoroutineContext().ensureActive()
  if(!authorized())break
  val r=try{send(e)}catch(e:CancellationException){throw e}catch(_:Exception){break}
  currentCoroutineContext().ensureActive()
  if(!authorized())break
  val state=reminderReceipt(e,r)
  check(state!="conflict"){"receipt_conflict"}
  if(dao.remove(e.org,e.member,e.device,e.deadline,e.eventId)==1){if(state=="acknowledged")ack++ else rejected++}
 }
 return ack to rejected
}
