package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeProcurementTest{
 @Test fun receiptAndLedgerAreAtomicAndReplayable(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="cooperative"))
  add(FarmCommand("g","org.group.create","f","g",name="G",studioValue=3))
  add(FarmCommand("m","org.member.add","f","m",plotId="g",name="M",reference="M1"))
  add(FarmCommand("v","coopvote.create","f","v",plotId="g",name="Achat : Maïs",date="2026-12-01",reference="V",studioValue=1))
  add(FarmCommand("b","coopvote.cast","f","v",plotId="m",date="2026-12-01",type="yes",reference="B",expectedVersion=1))
  add(FarmCommand("cl","coopvote.close","f","v",date="2026-12-01",reference="PV",expectedVersion=2))
  add(FarmCommand("p","procurement.create","f","p",plotId="v",name="Maïs",date="2026-12-02",reference="P",studioValue=1000,studioSecond=500))
  add(FarmCommand("i","stock.create","f","i",name="Maïs",unit="g",date="2026-12-02",reference="SKU"))
  val receipt=FarmCommand("r","procurement.receive","f","e",plotId="p",lotId="i",date="2026-12-03",reference="R",buyerAlias="S",name="STOCK",type="PAYABLE",studioValue=450,expectedVersion=1)
  assertNull(Agriculture.apply(s,receipt.copy(studioValue=501)).state)
  assertNull(Agriculture.apply(s,receipt.copy(type="STOCK")).state);assertEquals(0L,s.nativeInputs.first().quantity)
  add(receipt);assertEquals(1000L,s.nativeInputs.first().quantity);assertEquals(450L,s.ledgerEntries.first().amountXaf);assertTrue(s.nativePurchases.first().received)
  assertTrue(Agriculture.apply(s,receipt).duplicate);assertNull(Agriculture.apply(s,receipt.copy(id="r2",entityId="e2",reference="R2",expectedVersion=2)).state)
  assertTrue(NativeLocalRecovery.verify(s))
 }
}
