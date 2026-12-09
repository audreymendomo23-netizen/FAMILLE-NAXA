package cm.naxa.kultiva

import android.content.Context
import androidx.room.*
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json

// Adaptation du donneur DUO Room. Local demo only, no fabricated remote scope or receipt.
@Entity(tableName="farm_snapshots")
data class FarmSnapshotRow(@PrimaryKey val scope:String,val revision:Long,val body:String)
@Dao interface FarmSnapshotDao {
    @Query("SELECT * FROM farm_snapshots WHERE scope=:scope") suspend fun get(scope:String):FarmSnapshotRow?
    @Insert(onConflict=OnConflictStrategy.ABORT) suspend fun insert(row:FarmSnapshotRow)
    @Query("UPDATE farm_snapshots SET revision=:next, body=:body WHERE scope=:scope AND revision=:expected")
    suspend fun replace(scope:String,expected:Long,next:Long,body:String):Int
}
@Database(entities=[FarmSnapshotRow::class],version=1,exportSchema=false)
abstract class KultivaRoom:RoomDatabase(){ abstract fun snapshots():FarmSnapshotDao
    companion object { fun open(context:Context)=Room.databaseBuilder(context.applicationContext,KultivaRoom::class.java,"kultiva-local-room-v1").build() }
}
data class LocalFarmSnapshot(val revision:Long,val state:FarmState)
class RoomFarmRepository(private val db:KultivaRoom,private val scope:String){
    init{require(Regex("[A-Za-z0-9_-]{1,100}").matches(scope))}
    private val dao=db.snapshots()
    private fun decode(row:FarmSnapshotRow)=LocalFarmSnapshot(row.revision,Json.decodeFromString<FarmState>(row.body).also{require(it.schema==1)})
    suspend fun loadOrImport(legacy:()->FarmState):LocalFarmSnapshot=db.withTransaction {
        dao.get(scope)?.let{return@withTransaction decode(it)}
        val state=legacy();require(state.schema==1)
        val row=FarmSnapshotRow(scope,0,Json.encodeToString(state));dao.insert(row);decode(row)
    }
    // Explicit restore is local-only, refuses overwrite; existing schema and storage key unchanged.
    suspend fun restoreEmpty(backup:NativeLocalBackup):Boolean=db.withTransaction {
        if(backup.format!="agricolte-native-local-backup-v1"||backup.remoteConfirmed||!NativeLocalRecovery.verify(backup.agriculture))return@withTransaction false
        val current=dao.get(scope)
        if(current==null){dao.insert(FarmSnapshotRow(scope,0,Json.encodeToString(backup.agriculture)));true}
        else if(decode(current).state!=FarmState()||current.revision==Long.MAX_VALUE)false
        else dao.replace(scope,current.revision,current.revision+1,Json.encodeToString(backup.agriculture))==1
    }
    suspend fun save(expected:Long,next:FarmState):Boolean {
        require(expected>=0&&expected<Long.MAX_VALUE&&next.schema==1)
        return dao.replace(scope,expected,expected+1,Json.encodeToString(next))==1
    }
}
