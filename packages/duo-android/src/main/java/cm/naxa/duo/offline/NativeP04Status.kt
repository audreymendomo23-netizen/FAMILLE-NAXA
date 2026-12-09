package cm.naxa.duo.offline
data class NativeP04Row(val id:String,val kind:String,val state:String,val updatedAt:Long,val scope:OutboxScope)
interface NativeP04StatusHost:NativeWorkspaceHost{
 suspend fun p04Status(scope:OutboxScope):List<NativeP04Row>
}
class NativeP04Status(private val host:NativeP04StatusHost,private val scope:OutboxScope,private val clock:()->Long=System::currentTimeMillis){
 suspend fun available():List<NativeP04Row>{
  val before=host.session.value?:error("SESSION_REQUIRED")
  require(before.scope==scope&&before.expiresAt>clock())
  val rows=host.p04Status(scope)
  val after=host.session.value
  require(before==after&&before.expiresAt>clock()&&rows.size<=200)
  val kinds=when(scope.appId){"naxa-hotel"->setOf("folio","invoice","loyalty","event","group");"campus237"->setOf("portfolio","transfer","gate","bus","recovery","community");else->emptySet()}
  val states=setOf("pending","committed","review_required","cancelled","expired","unavailable")
  return rows.groupBy{it.id}.values.filter{it.size==1}.map{it.single()}.filter{ScopedOutboxPolicy.canonicalId(it.id)&&it.scope==scope&&it.kind in kinds&&"p04.read."+it.kind in before.permissions&&it.state in states&&it.updatedAt>=0&&it.updatedAt<=clock()}
 }
}
