package cm.naxa.cotiz
import androidx.room.*
@Entity(tableName="cotiz_scoped_outbox",primaryKeys=["memberId","deviceId","eventId"])
data class ScopedEvent(val memberId:String,val deviceId:String,val eventId:String,val groupId:String?,val action:String,val encryptedPayload:String,val version:Int?,val state:String="pending",val createdAt:Long=System.currentTimeMillis())
@Dao interface ScopedOutboxDao{
 @Insert(onConflict=OnConflictStrategy.IGNORE) suspend fun enqueue(event:ScopedEvent):Long
 @Query("SELECT * FROM cotiz_scoped_outbox WHERE memberId=:member AND deviceId=:device AND state IN ('pending','conflict') ORDER BY createdAt,eventId") suspend fun pending(member:String,device:String):List<ScopedEvent>
 @Query("DELETE FROM cotiz_scoped_outbox WHERE memberId=:member AND deviceId=:device AND eventId=:id AND state IN ('pending','conflict')") suspend fun discard(member:String,device:String,id:String):Int
 @Query("UPDATE cotiz_scoped_outbox SET state=:state WHERE memberId=:member AND deviceId=:device AND eventId=:id AND state='pending'") suspend fun resolve(member:String,device:String,id:String,state:String):Int
}
@Database(entities=[ScopedEvent::class],version=1,exportSchema=false)
abstract class ScopedOutboxDb:RoomDatabase(){abstract fun events():ScopedOutboxDao}
