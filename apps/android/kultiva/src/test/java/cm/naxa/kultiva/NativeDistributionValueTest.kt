package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeDistributionValueTest{
 @Test fun integerValuationAndOnePosting(){
  val s=FarmState(farms=listOf(FarmRecord("f","F","individual")),nativePurchases=listOf(NativePurchase("p","f","g","v","Maïs",3,100,"2026-12-01","R",received=true,amountXaf=100)),nativeAllocations=listOf("a","b","c").map{NativePurchaseAllocation(it,"f","p","m","i",1,"2026-12-02",it)})
  assertEquals(listOf(33L,33L,34L),NativeLedger.distributionSources(s,"f").map{it.amountXaf})
  assertTrue(NativeLedger.distributionSources(s,"g").isEmpty())
  val c=FarmCommand("e","ledger.distribution","f","e",plotId="a",name="DISTRIBUTION",type="STOCK",date="2026-12-02",reference="E",studioValue=999)
  assertNull(NativeLedger.apply(s,c.copy(date="2026-12-01")).state)
  val next=checkNotNull(NativeLedger.apply(s,c).state);assertEquals(33L,next.ledgerEntries.first().amountXaf)
  assertNull(NativeLedger.apply(next,c.copy(id="e2",entityId="e2",reference="E2")).state)
 }
}
