package cm.naxa.kiosko
import android.content.Context
import androidx.room.Room
import androidx.room.withTransaction
import java.security.MessageDigest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// Separate online write-ahead journal. Never migrate old offline drafts or grant offline rights.
object NativeRecoveryDatabase {
 @Volatile private var db:SecureTreasuryDb?=null
 @Synchronized fun get(context:Context):SecureTreasuryDb=db?:Room.databaseBuilder(context.applicationContext,SecureTreasuryDb::class.java,"kiosko-online-recovery-v1").build().also{db=it}
}
object NativeRecoveryPolicy {
 fun stamp(s:TreasuryScope):String=MessageDigest.getInstance("SHA-256").digest(listOf(s.orgId,s.appId,s.siteId,s.userId).joinToString(":").toByteArray(Charsets.UTF_8)).take(16).joinToString(""){"%02x".format(it.toInt() and 255)}
 fun requireExpected(c:TreasuryCommand?,event:String):TreasuryCommand {check(c!=null&&c.eventId==event){"STORAGE_CONFLICT"};return c}
}
class NativeDurableTreasury(private val scope:TreasuryScope,private val gateway:NativeTreasuryGateway,private val db:SecureTreasuryDb){
 private val stamp=NativeRecoveryPolicy.stamp(scope)
 private val id=TreasuryEncryption.scopeKey(scope,stamp)
 private val dao=db.queue()
 private suspend fun pending():TreasuryCommand?=withContext(Dispatchers.IO){
  val rows=dao.list(id);check(rows.size<=1){"STORAGE_CONFLICT"}
  rows.singleOrNull()?.let{TreasuryEncryption.open(scope,stamp,it,TreasuryKeyStore.key(scope,stamp))}
 }
 suspend fun restore():TreasuryCommand?{gateway.read(scope);return pending()}
 suspend fun stage(c:TreasuryCommand){
  check(gateway.read(scope).version==c.version){"VERSION_CONFLICT"}
  withContext(Dispatchers.IO){db.withTransaction{
   check(dao.list(id).isEmpty()){"STORAGE_CONFLICT"}
   dao.insert(TreasuryEncryption.seal(scope,stamp,c,TreasuryKeyStore.key(scope,stamp)))
  }}
 }
 suspend fun send(event:String):TreasuryReceipt{
  gateway.read(scope);val c=NativeRecoveryPolicy.requireExpected(pending(),event)
  val r=gateway.post(scope,c);check(TreasuryContract.accepts(scope,c,r))
  check(dao.remove(id,event)==1){"STORAGE_CONFLICT"};return r
 }
}
