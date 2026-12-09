package cm.naxa.duo.offline
import android.content.Context
import androidx.room.Room
import kotlinx.coroutines.flow.StateFlow
data class NativeWorkspaceSession(val scope:OutboxScope,val permissions:Set<String>,val expiresAt:Long)
interface NativeWorkspaceHost {
 val session:StateFlow<NativeWorkspaceSession?>
 suspend fun refresh()
 suspend fun references(scope:OutboxScope):List<CommandV2>
 suspend fun send(command:CommandV2):CommandV2Receipt?
}
interface NativeWorkspaceHostProvider { fun workspaceHost(appId:String):NativeWorkspaceHost? }
class NativeBusinessWorkspace(context:Context,private val host:NativeWorkspaceHost,private val scope:OutboxScope,private val clock:()->Long=System::currentTimeMillis):AutoCloseable {
 private val db=Room.databaseBuilder(context.applicationContext,CommandOutboxV2Db::class.java,"duo_business_outbox_v2.db").build()
 private fun allowed(c:CommandV2):Boolean {val s=host.session.value?:return false;return s.scope==scope&&c.scope==scope&&s.expiresAt>clock()&&c.action in s.permissions}
 private val queue=CommandOutboxV2(db.commands(),scope,::allowed)
 private val sync=CommandOutboxV2Sync(queue,scope,::allowed,host::send)
 suspend fun available():List<CommandV2>{val refs=host.references(scope);require(refs.size<=200);return refs.filter(::allowed).groupBy{it.commandId}.values.filter{it.size==1}.map{it.single()}}
 suspend fun enqueue(id:String){val c=available().singleOrNull{it.commandId==id}?:error("REFERENCE_REQUIRED");queue.enqueue(c)}
 suspend fun pending():List<CommandOutboxV2Row> = queue.list()
 suspend fun synchronize():Int=sync.syncPending()
 override fun close(){db.close()}
}
