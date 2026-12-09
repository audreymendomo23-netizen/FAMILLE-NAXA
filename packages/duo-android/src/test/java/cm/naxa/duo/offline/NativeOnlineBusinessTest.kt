package cm.naxa.duo.offline

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test

class NativeOnlineBusinessTest {
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 private fun scope(app:String)=OutboxScope(app,id(1),id(2),id(3),id(4))
 private class Host(initial:NativeWorkspaceSession):NativeOnlineBusinessHost{
  override val session=MutableStateFlow<NativeWorkspaceSession?>(initial)
  var refs=emptyList<NativeBusinessReference>()
  var calls=0
  var result:suspend (OutboxScope,NativeBusinessReference)->NativeBusinessReceipt?={s,r->NativeBusinessReceipt(r,s,"committed")}
  override suspend fun refresh(){}
  override suspend fun references(scope:OutboxScope)=emptyList<CommandV2>()
  override suspend fun send(command:CommandV2):CommandV2Receipt?=error("No offline execution")
  override suspend fun businessReferences(scope:OutboxScope)=refs
  override suspend fun executeBusiness(scope:OutboxScope,reference:NativeBusinessReference):NativeBusinessReceipt?{calls++;return result(scope,reference)}
 }
 @Test fun hotelThreeActionsOnline()=runBlocking{
  val s=scope("naxa-hotel");val actions=setOf("reception.checkin","reception.checkout","night.close")
  val h=Host(NativeWorkspaceSession(s,actions,2000));h.refs=actions.mapIndexed{i,a->NativeBusinessReference(id(10+i),s.siteId,a)}
  val w=NativeOnlineBusiness(h,s){1000};assertEquals(3,w.available().size);for(r in h.refs)assertEquals("committed",w.execute(r).status);assertEquals(3,h.calls)
 }
 @Test fun campusTwoActionsOnline()=runBlocking{
  val s=scope("campus237");val actions=setOf("school.payment","transfer.repair")
  val h=Host(NativeWorkspaceSession(s,actions,2000));h.refs=actions.mapIndexed{i,a->NativeBusinessReference(id(10+i),s.siteId,a)}
  val w=NativeOnlineBusiness(h,s){1000};assertEquals(2,w.available().size);for(r in h.refs)assertEquals("committed",w.execute(r).status);assertEquals(2,h.calls)
 }
 @Test fun wrongScopeDuplicateAndForeignActionDenied()=runBlocking{
  val s=scope("campus237");val h=Host(NativeWorkspaceSession(s,setOf("school.payment","night.close"),2000));val r=NativeBusinessReference(id(10),s.siteId,"school.payment")
  h.refs=listOf(r,r.copy(siteId=id(9)),r.copy(id=id(11),action="night.close"))
  val w=NativeOnlineBusiness(h,s){1000};assertTrue(w.available().isEmpty());assertTrue(runCatching{w.execute(r)}.isFailure);assertEquals(0,h.calls)
 }
 @Test fun wrongAckAndRevokedSessionNeverConfirm()=runBlocking{
  val s=scope("campus237");val h=Host(NativeWorkspaceSession(s,setOf("school.payment"),2000));val r=NativeBusinessReference(id(10),s.siteId,"school.payment");h.refs=listOf(r)
  val w=NativeOnlineBusiness(h,s){1000};h.result={scope,ref->NativeBusinessReceipt(ref,scope.copy(deviceId=id(99)),"committed")};assertTrue(runCatching{w.execute(r)}.isFailure)
  h.result={scope,ref->h.session.value=null;NativeBusinessReceipt(ref,scope,"committed")};assertTrue(runCatching{w.execute(r)}.isFailure)
 }
 @Test fun networkFailureAndReviewAreNotSuccess()=runBlocking{
  val s=scope("naxa-hotel");val h=Host(NativeWorkspaceSession(s,setOf("night.close"),2000));val r=NativeBusinessReference(id(10),s.siteId,"night.close");h.refs=listOf(r)
  val w=NativeOnlineBusiness(h,s){1000};h.result={_,_->null};assertTrue(runCatching{w.execute(r)}.isFailure);h.result={scope,ref->NativeBusinessReceipt(ref,scope,"review_required")};assertTrue(runCatching{w.execute(r)}.isFailure)
 }
}
