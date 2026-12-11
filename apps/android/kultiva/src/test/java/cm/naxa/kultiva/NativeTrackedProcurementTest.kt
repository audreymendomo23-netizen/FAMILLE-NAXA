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
  val move=FarmCommand("move","inputlot.relocate","f","r",plotId="i",name="Magasin A",date="2026-12-04",reference="MOVE",studioValue=200,structure="confirmed",expectedVersion=3)
  val lots=s.nativeInputLots;val movements=s.nativeInputMoves;val value=NativeStockValue.calculate(s,"f").remainingXaf
  assertNull(Agriculture.apply(s,move.copy(studioValue=199)).state);assertNull(Agriculture.apply(s,move.copy(buyerAlias="Autre")).state);assertNull(Agriculture.apply(s,move.copy(structure="")).state);assertNull(Agriculture.apply(s,move.copy(farmId="g")).state)
  add(move);assertEquals(lots,s.nativeInputLots);assertEquals(movements,s.nativeInputMoves);assertEquals(200L,s.nativeInputs.first().quantity);assertEquals("Magasin A",NativeInputLots.location(s,s.nativeInputLots.first()));assertEquals(value,NativeStockValue.calculate(s,"f").remainingXaf);assertEquals(listOf(LocalStockLocationValue("Magasin A","90",1)),NativeStockValue.calculate(s,"f").byLocation);assertTrue(Agriculture.apply(s,move).duplicate)
  assertNull(Agriculture.apply(s,move.copy(id="stale")).state)
  add(move.copy(id="move2",expectedVersion=4,buyerAlias="Magasin A",name="Magasin B",date="2026-12-05",reference="MOVE2"));assertEquals("Magasin B",NativeInputLots.location(s,s.nativeInputLots.first()));assertEquals("90",NativeStockValue.calculate(s,"f").remainingXaf)
  add(move.copy(id="split",kind="inputlot.transfer",expectedVersion=5,buyerAlias="Magasin B",name="Magasin C",date="2026-12-05",reference="SPLIT",studioValue=75));assertEquals(listOf(NativeInputLots.LocationQuantity("Magasin B",125),NativeInputLots.LocationQuantity("Magasin C",75)),NativeInputLots.locations(s,s.nativeInputLots.first()));assertEquals("90",NativeStockValue.calculate(s,"f").remainingXaf);assertEquals(90L,NativeStockValue.calculate(s,"f").byLocation.sumOf{it.remainingXaf.toLong()})
  val loss=FarmCommand("loss","inputlot.loss","f","r",plotId="i",date="2026-12-05",reference="LOSS",studioValue=76,structure="location_selected",offerId="Magasin C",expectedVersion=6);assertNull(Agriculture.apply(s,loss).state);assertNull(Agriculture.apply(s,a.copy(id="a2",entityId="a2",date="2026-12-05",reference="A2",studioValue=10,expectedVersion=6)).state);add(loss.copy(studioValue=25));assertEquals(175L,s.nativeInputLots.first().remaining);assertEquals(listOf(125L,50L),NativeInputLots.locations(s,s.nativeInputLots.first()).map{it.quantity})
 }
}
