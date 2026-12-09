package cm.naxa.duo.offline

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.RoomDatabase

// Separate candidate database, no destructive migration of the existing review outbox.
@Entity(tableName="duo_command_outbox_v2", primaryKeys=["appId","organizationId","siteId","memberId","deviceId","commandId"])
data class CommandOutboxV2Row(val appId:String,val organizationId:String,val siteId:String,val memberId:String,val deviceId:String,val commandId:String,val action:String,val aggregateId:String,val expectedVersion:Long,val state:String="pending",val revision:Long=0)
@Dao
interface CommandOutboxV2Dao {
    @Insert(onConflict=OnConflictStrategy.ABORT)
    suspend fun insert(row:CommandOutboxV2Row)
    @Query("SELECT * FROM duo_command_outbox_v2 WHERE appId=:app AND organizationId=:org AND siteId=:site AND memberId=:member AND deviceId=:device")
    suspend fun list(app:String,org:String,site:String,member:String,device:String):List<CommandOutboxV2Row>
    @Query("UPDATE duo_command_outbox_v2 SET state=:next,revision=revision+1 WHERE appId=:app AND organizationId=:org AND siteId=:site AND memberId=:member AND deviceId=:device AND commandId=:id AND action=:action AND aggregateId=:aggregate AND expectedVersion=:version AND revision=:revision AND state IN ('pending','retry')")
    suspend fun transition(app:String,org:String,site:String,member:String,device:String,id:String,action:String,aggregate:String,version:Long,revision:Long,next:String):Int
}
@Database(entities=[CommandOutboxV2Row::class],version=1,exportSchema=false)
abstract class CommandOutboxV2Db:RoomDatabase(){abstract fun commands():CommandOutboxV2Dao}
class CommandOutboxV2(private val dao:CommandOutboxV2Dao,private val scope:OutboxScope,private val authorized: (CommandV2)->Boolean) {
    suspend fun enqueue(command:CommandV2) {
        require(command.scope==scope && authorized(command))
        dao.insert(CommandOutboxV2Row(scope.appId,scope.organizationId,scope.siteId,scope.memberId,scope.deviceId,command.commandId,command.action,command.aggregateId,command.expectedVersion))
    }
    suspend fun list():List<CommandOutboxV2Row> = dao.list(scope.appId,scope.organizationId,scope.siteId,scope.memberId,scope.deviceId).filter { authorized(CommandV2(scope,it.commandId,it.action,it.aggregateId,it.expectedVersion)) }
    internal suspend fun applyReceipt(command:CommandV2,receipt:CommandV2Receipt?,revision:Long):Boolean {
        if(command.scope!=scope || !authorized(command) || revision<0)return false
        return dao.transition(scope.appId,scope.organizationId,scope.siteId,scope.memberId,scope.deviceId,command.commandId,command.action,command.aggregateId,command.expectedVersion,revision,CommandOutboxV2Policy.next(command,receipt))==1
    }
}
