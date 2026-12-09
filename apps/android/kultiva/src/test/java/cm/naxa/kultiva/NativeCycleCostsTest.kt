package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeCycleCostsTest{
 @Test fun boundedIndirectCostAndReversal(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10))
  add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("l","ledger.post","f","l",name="OVERHEAD",type="PAYABLE",date="2026-12-02",reference="L",studioValue=100))
  val cost=FarmCommand("a","costallocation.assign","f","a",plotId="l",cycleId="c",date="2026-12-02",reference="A",studioValue=60,structure="distinct_declared")
  assertNull(Agriculture.apply(s,cost.copy(structure="")).state);add(cost)
  assertEquals(40L,NativeCycleCosts.sources(s,"f").first().remainingXaf)
  assertEquals("-60",NativeCycleCosts.summary(s,"f","c")?.indicativeDifferenceXaf)
  assertNull(Agriculture.apply(s,cost.copy(id="b",entityId="b",reference="B",studioValue=41)).state)
  add(FarmCommand("r","ledger.reverse","f","r",plotId="l",date="2026-12-03",reference="R"))
  assertEquals(1,NativeCycleCosts.summary(s,"f","c")?.excludedAllocations)
  assertEquals("0",NativeCycleCosts.summary(s,"f","c")?.indicativeDifferenceXaf);assertTrue(NativeLocalRecovery.verify(s))
 }
}
