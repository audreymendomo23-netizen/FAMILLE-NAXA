package cm.naxa.duo.offline

// Online-only P01 business references: no editable amount, no local queue, no token.
data class NativeBusinessReference(val id:String,val siteId:String,val action:String)
data class NativeBusinessReceipt(val reference:NativeBusinessReference,val scope:OutboxScope,val status:String)
interface NativeOnlineBusinessHost:NativeWorkspaceHost {
 suspend fun businessReferences(scope:OutboxScope):List<NativeBusinessReference>
 suspend fun executeBusiness(scope:OutboxScope,reference:NativeBusinessReference):NativeBusinessReceipt?
}
class NativeOnlineBusiness(private val host:NativeOnlineBusinessHost,private val scope:OutboxScope,private val clock:()->Long=System::currentTimeMillis) {
 private val actions=when(scope.appId){
  "naxa-hotel"->setOf("reception.checkin","reception.checkout","night.close")
  "campus237"->setOf("school.payment","transfer.repair")
  else->emptySet()
 }
 private fun current():NativeWorkspaceSession {
  val s=host.session.value?:error("SESSION_REQUIRED")
  require(s.scope==scope&&s.expiresAt>clock())
  return s
 }
 private fun eligible(s:NativeWorkspaceSession,r:NativeBusinessReference)=ScopedOutboxPolicy.canonicalId(r.id)&&r.siteId==scope.siteId&&r.action in actions&&r.action in s.permissions
 suspend fun available():List<NativeBusinessReference>{
  val before=current();val refs=host.businessReferences(scope);val after=current()
  require(before==after&&refs.size<=200)
  return refs.groupBy{it.id}.values.filter{it.size==1}.map{it.single()}.filter{eligible(after,it)}
 }
 suspend fun execute(reference:NativeBusinessReference):NativeBusinessReceipt{
  val before=current()
  require(available().singleOrNull{it==reference}!=null&&before==current()&&eligible(before,reference))
  val receipt=host.executeBusiness(scope,reference)?:error("ACK_REQUIRED")
  val after=current()
  require(before==after&&eligible(after,reference)&&receipt.scope==scope&&receipt.reference==reference&&receipt.status=="committed")
  return receipt
 }
}
