package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.*
class NativeFinanceSyncTest{
 private fun id(n:Int)="81000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 @Test fun nativeJournalMapsAndReplicaIsAtomic(){
  val scope=FinanceScope(id(1),id(2))
  var s=FarmState(farms=listOf(FarmRecord(scope.siteId,"Ferme","individual")))
  s=Agriculture.apply(s,FarmCommand(id(4),"sector.finance.record",scope.siteId,id(3),date="2026-12-01",type="income",reference="A",studioValue=1000)).state!!
  s=Agriculture.apply(s,FarmCommand(id(5),"sector.finance.lock",scope.siteId,id(3),date="2026-12-02",reference="L",expectedVersion=1)).state!!
  val events=NativeFinanceSync.events(s,scope)!!;assertEquals(2,events.size)
  val rows=events.mapIndexed{i,e->FinanceWireRow(FinanceWireReceipt(e.eventId,scope.siteId,scope.organizationId,e.entryId,i+1,(10+i).toString(),"acknowledged",false,false),FinanceWireCommand(e.expectedVersion,e.command))}
  val initial=FinanceReplica(scope);val page=FinanceWirePage(scope.siteId,scope.organizationId,rows,"11",false)
  val r=NativeFinanceSync.project(initial,page)!!;assertTrue(r.entries.single().locked);assertEquals("1000",NativeFinanceSync.totals(r)["income"]);assertTrue(initial.entries.isEmpty())
  assertNull(NativeFinanceSync.project(initial,page.copy(events=listOf(rows[0],rows[1].copy(receipt=rows[1].receipt.copy(posted=true))))))
  assertNull(NativeFinanceSync.project(r,page));assertNull(NativeFinanceSync.project(initial,page.copy(organizationId=id(9))))
  assertTrue(runCatching{NativeFinanceSync.push("https://example.com","fixture",scope,events[0])}.isFailure)
 }
}
