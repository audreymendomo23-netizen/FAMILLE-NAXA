package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativePartialProcurementTest{
 @Test fun partialReceiptsBudgetDistributionAndReplay(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="cooperative"))
  add(FarmCommand("g","org.group.create","f","g",name="G",studioValue=3))
  add(FarmCommand("m","org.member.add","f","m",plotId="g",name="M",reference="M"))
  add(FarmCommand("v","coopvote.create","f","v",plotId="g",name="Achat : Maïs",date="2026-12-01",reference="V",studioValue=1))
  add(FarmCommand("b","coopvote.cast","f","v",plotId="m",date="2026-12-01",type="yes",reference="B",expectedVersion=1))
  add(FarmCommand("cl","coopvote.close","f","v",date="2026-12-01",reference="PV",expectedVersion=2))
  add(FarmCommand("p","procurement.create","f","p",plotId="v",name="Maïs",date="2026-12-02",reference="P",studioValue=1000,studioSecond=500))
  add(FarmCommand("i","stock.create","f","i",name="Maïs",unit="g",date="2026-12-02",reference="SKU"))
  val r=FarmCommand("r1","procurement.receive","f","r1",plotId="p",lotId="i",quantity=400,date="2026-12-02",reference="R1",buyerAlias="S",name="STOCK",type="PAYABLE",studioValue=180,expectedVersion=1)
  assertNull(Agriculture.apply(s,r.copy(studioValue=500)).state);add(r)
  assertFalse(s.nativePurchases.first().received);assertEquals(600L,NativeProcurement.remainingG(s,s.nativePurchases.first()))
  val second=r.copy(id="r2",entityId="r2",quantity=600,studioValue=300,reference="R2",date="2026-12-03",expectedVersion=2)
  assertNull(Agriculture.apply(s,second.copy(studioValue=321)).state)
  assertNull(Agriculture.apply(s,second.copy(quantity=601)).state)
  add(FarmCommand("a1","procurement.allocate","f","a1",plotId="p",lotId="r1",buyerAlias="m",date="2026-12-02",reference="A1",studioValue=200,expectedVersion=2))
  assertEquals(90L,NativeLedger.distributionSources(s,"f").first().amountXaf)
  add(second.copy(expectedVersion=3));assertTrue(s.nativePurchases.first().received);assertEquals(800L,s.nativeInputs.first().quantity)
  assertEquals(480L,s.ledgerEntries.sumOf{it.amountXaf})
  assertTrue(Agriculture.apply(s,second.copy(expectedVersion=3)).duplicate);assertTrue(NativeLocalRecovery.verify(s))
 }
}
