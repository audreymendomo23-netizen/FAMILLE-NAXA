package cm.naxa.duo.offline

import androidx.room.Database
import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Index
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase

@Entity(tableName = "duo_scoped_outbox", indices = [Index(value = ["appId","organizationId","memberId","siteId","deviceId","state","createdAt"])])
data class ScopedOutboxRow(
    @PrimaryKey val eventId: String, val appId: String, val organizationId: String,
    val memberId: String, val siteId: String, val deviceId: String,
    val action: String, val aggregateId: String, val createdAt: Long, val state: String = "queued"
)
@Dao
interface ScopedOutboxDao {
    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insert(row: ScopedOutboxRow)
    @Query("SELECT * FROM duo_scoped_outbox WHERE appId=:app AND organizationId=:org AND memberId=:member AND siteId=:site AND deviceId=:device ORDER BY createdAt,eventId")
    suspend fun list(app:String,org:String,member:String,site:String,device:String):List<ScopedOutboxRow>
    @Query("UPDATE duo_scoped_outbox SET state=:next WHERE eventId=:event AND appId=:app AND organizationId=:org AND memberId=:member AND siteId=:site AND deviceId=:device AND action=:action AND aggregateId=:aggregate AND state='queued'")
    suspend fun transition(event:String,app:String,org:String,member:String,site:String,device:String,action:String,aggregate:String,next:String):Int
}
@Database(entities=[ScopedOutboxRow::class],version=1,exportSchema=false)
abstract class ScopedOutboxDb:RoomDatabase(){abstract fun outbox():ScopedOutboxDao}
class ScopedOutbox(private val dao:ScopedOutboxDao,private val scope:OutboxScope) {
    suspend fun enqueue(intent:OutboxIntent) {
        require(intent.scope==scope)
        dao.insert(ScopedOutboxRow(intent.eventId,scope.appId,scope.organizationId,scope.memberId,scope.siteId,scope.deviceId,intent.action,intent.aggregateId,intent.createdAt))
    }
    suspend fun list():List<ScopedOutboxRow> = dao.list(scope.appId,scope.organizationId,scope.memberId,scope.siteId,scope.deviceId)
    // Reserved for a future verified server transport, never invoked by the demo UI.
    internal suspend fun applyTransportReceipt(intent:OutboxIntent,receipt:TransportReceipt):Boolean {
        if(intent.scope!=scope||!ScopedOutboxPolicy.matches(intent,receipt))return false
        return dao.transition(intent.eventId,scope.appId,scope.organizationId,scope.memberId,scope.siteId,scope.deviceId,intent.action,intent.aggregateId,receipt.state)==1
    }
}
