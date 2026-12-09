package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
@Serializable data class NativeSiteSession(val siteId:String,val organizationId:String,val actorId:String,val role:String,val roleVersion:Int,val active:Boolean)
@Serializable data class NativeFieldView(val siteId:String,val organizationId:String,val revision:Int,val herds:JsonArray,val animalEvents:JsonArray,val ponds:JsonArray,val fishCycles:JsonArray,val fishEvents:JsonArray)
data class NativeFieldReview(val identity:NativeSiteSession,val revision:Int,val commands:List<CanonicalNativeCommand>,val selected:CanonicalNativeCommand)
interface NativeFieldPort {
 fun session(token:String):NativeSiteSession
 fun view(token:String):NativeFieldView
 fun push(token:String,revision:Int,command:CanonicalNativeCommand):CanonicalNativeReceipt
}
interface NativeFieldCheckpointPort {
 suspend fun load():NativeReceiptCheckpoint?
 suspend fun save(expected:Long,next:NativeReceiptCheckpoint):Boolean
}
class LoopbackNativeFieldPort(private val base:String,private val scope:FinanceScope):NativeFieldPort{
 override fun session(token:String)=NativeCanonical.session(base,token,scope)
 override fun view(token:String)=NativeCanonical.fieldView(base,token,scope)
 override fun push(token:String,revision:Int,command:CanonicalNativeCommand)=NativeCanonical.push(base,token,scope,revision,command)
}
// Explicit single-command field submission. No local merge, silent rebase or credential persistence.
// The server, not a native projection, validates business invariants.
class NativeFieldSessionController(private val scope:FinanceScope,private val tokenProvider:suspend ()->String,private val port:NativeFieldPort,private val openStore:(String)->NativeFieldCheckpointPort){
 private val allowed=setOf("herd.create","herd.event","pond.create","fish.create","fish.event","fish.close")
 private var review:NativeFieldReview?=null
 private fun commands(s:FarmState):List<CanonicalNativeCommand>{
  val p=requireNotNull(NativeCanonical.preflight(s,scope.siteId))
  require(p.ready&&p.commands.all{it.kind in allowed}&&p.commands.map{it.id}.toSet().size==p.commands.size)
  return p.commands
 }
 private fun checked(token:String):NativeSiteSession {
  val s=port.session(token)
  require(s.siteId==scope.siteId&&s.organizationId==scope.organizationId&&s.active&&s.role in setOf("administrator","field")&&s.roleVersion>0)
  return s
 }
 private fun view(token:String):NativeFieldView{
  val v=port.view(token);require(v.siteId==scope.siteId&&v.organizationId==scope.organizationId&&v.revision in 0..1000);return v
 }
 suspend fun prepare(local:FarmState,eventId:String):NativeFieldReview=withContext(Dispatchers.IO){
  review=null;val all=commands(local);val selected=all.single{it.id==eventId}
  val token=tokenProvider();val identity=checked(token);val remote=view(token)
  NativeFieldReview(identity,remote.revision,all,selected).also{review=it}
 }
 suspend fun confirm(local:FarmState):CanonicalNativeReceipt=withContext(Dispatchers.IO){
  val previous=requireNotNull(review);review=null
  require(commands(local)==previous.commands)
  val token=tokenProvider();val identity=checked(token);require(identity==previous.identity)
  val remote=view(token);require(remote.revision==previous.revision)
  val store=openStore(identity.actorId)
  val saved=store.load()?:NativeReceiptCheckpoint(scope,identity.actorId)
  require(saved.scope==scope&&saved.actorId==identity.actorId&&NativeReceiptLedger.valid(saved))
  val receipt=port.push(token,remote.revision,previous.selected)
  require(receipt.revision in 1..minOf(remote.revision+1,1000))
  val next=requireNotNull(NativeReceiptLedger.append(saved,previous.selected,receipt))
  if(next!=saved)require(store.save(saved.generation,next))
  receipt
 }
}
fun nativeRoomFieldStore(db:KultivaRoom,scope:FinanceScope,actorId:String):NativeFieldCheckpointPort{
 val repo=NativeReceiptRepository(db,scope,actorId)
 return object:NativeFieldCheckpointPort{
  override suspend fun load()=repo.load()
  override suspend fun save(expected:Long,next:NativeReceiptCheckpoint)=repo.save(expected,next)
 }
}
