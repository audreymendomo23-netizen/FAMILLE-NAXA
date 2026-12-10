package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP03Test {
 @Test fun futureCatalogDoesNotReserveAndPresentLinksOffer(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"));add(FarmCommand("h","event.record","f","h",cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=10000,unit="g"))
  val future=FarmCommand("future","exchange.catalog","f","future",plotId="c",type="future",name="A",buyerAlias="Centre",crop="2026-12-10",date="2026-12-03",reference="F",quantity=3000,priceXafPerKg=500,structure="confirmed")
  assertNull(Agriculture.apply(s,future.copy(farmId="g")).state);add(future);assertTrue(s.offers.isEmpty());assertTrue(s.nativeCatalog.first().forecast)
  add(FarmCommand("o","offer.create","f","o",lotId="h",name="Maïs",quantity=2000,priceXafPerKg=500))
  add(future.copy(id="present",entityId="present",plotId="o",type="present",crop="2026-12-03"))
  add(FarmCommand("r","order.reserve","f","r",offerId="o",buyerAlias="B",quantity=1000,expectedVersion=1));assertEquals(1000L,Commerce.availableOffer(s,s.offers.first()));assertEquals("o",s.nativeCatalog.last().targetId);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun pricesGroupByQualityAndUnitExcludeFuture(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"))
  val p=FarmCommand("p1","exchange.priceDetailed","f","p1",name="Maïs",crop="M",buyerAlias="A",type="kg",priceXafPerKg=500,date="2026-12-03",reference="S1",structure="confirmed")
  add(p);assertNull(Agriculture.apply(s,p.copy(id="dup",entityId="dup")).state)
  add(p.copy(id="p2",entityId="p2",reference="S2",priceXafPerKg=701));add(p.copy(id="p3",entityId="p3",reference="S3",buyerAlias="B",priceXafPerKg=900));add(p.copy(id="p4",entityId="p4",reference="S4",type="piece",priceXafPerKg=30));add(p.copy(id="p5",entityId="p5",reference="S5",date="2026-12-11",priceXafPerKg=10000))
  val rows=NativeExchange.priceSummary(s,"f","2026-12-10");assertEquals(3,rows.size);assertEquals(600L,rows.first{it.grade=="A"&&it.unit=="kg"}.median);assertTrue(NativeExchange.priceSummary(s,"g","2026-12-10").isEmpty());assertTrue(NativeLocalRecovery.verify(s))
 }
}