package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeTrackedProcurementTest{
 @Test fun trackedReceiptAndDistribution(){
  var s=FarmState(farms=listOf(FarmRecord("f","F","cooperative")),nativeInputs=listOf(NativeInputItem("i","f","Maïs","M","g")),nativePurchases=listOf(NativePurchase("p","f","g","v","Maïs",1000,500,"2026-12-01","P")),nativeMembers=listOf(NativeMember("m","f","g","M","R")))
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  val r=FarmCommand("r","procurement.receive","f","r",plotId="p",lotId="i",quantity=400,date="2026-12-02",reference="R",buyerAlias="S",name="STOCK",type="PAYABLE",studioValue=180,expectedVersion=1,offerId="L1",crop="2026-12-05")
  assertNull(Agriculture.apply(s,r.copy(crop="2026-12-01")).state);add(r)
  assertEquals(400L,s.nativeInputLots.first().remaining);assertEquals(0L,NativeInputLots.untracked(s,s.nativeInputs.first()))
  val a=FarmCommand("a","procurement.allocate","f","a",plotId="p",lotId="r",buyerAlias="m",date="2026-12-03",reference="A",studioValue=200,expectedVersion=2)
  assertNull(Agriculture.apply(s,a.copy(date="2026-12-06")).state);add(a)
  assertEquals(200L,s.nativeInputLots.first().remaining);assertEquals(200L,s.nativeInputs.first().quantity);assertEquals(90L,NativeLedger.distributionSources(s,"f").first().amountXaf)
 }
}
