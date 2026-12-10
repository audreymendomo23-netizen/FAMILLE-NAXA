package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP04Test{
 @Test fun substituteAndReleaseCapacityWithReplay(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  for(h in listOf("h","h2"))add(FarmCommand(h,"event.record","f",h,cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=5000,unit="g"))
  add(FarmCommand("d","exchange.demand","f","d",name="Maïs",buyerAlias="B",offerId="Centre",type="B2B",quantity=2000,crop="2026-12-10",date="2026-12-03",reference="D",structure="confirmed"))
  add(FarmCommand("rev","exchange.demandReview","f","d",date="2026-12-03",reference="R",structure="confirmed",expectedVersion=1))
  add(FarmCommand("q","exchange.quote","f","q",plotId="d",lotId="h",name="Maïs",buyerAlias="B",quantity=1000,priceXafPerKg=500,crop="2026-12-10",date="2026-12-03",reference="Q"))
  add(FarmCommand("a","exchange.accept","f","q",lotId="r",offerId="o",date="2026-12-03",reference="A",structure="confirmed",expectedVersion=1))
  add(FarmCommand("o2","offer.create","f","o2",lotId="h2",name="Maïs",quantity=2000,priceXafPerKg=500))
  add(FarmCommand("ct","exchange.contractDraft","f","ct",plotId="q",studioValue=1,name="Conditions locales",date="2026-12-03",reference="CT",structure="confirmed"))
  assertTrue(NativeExchange.contractCurrent(s,s.nativeContracts.single()))
  val sub=FarmCommand("sub","order.substitute","f","r",offerId="o2",expectedVersion=1,studioValue=1,reference="CONSENT",structure="confirmed")
  assertNull(Agriculture.apply(s,sub.copy(structure="")).state);assertNull(Agriculture.apply(s,sub.copy(studioValue=0)).state);assertNull(Agriculture.apply(s,sub.copy(farmId="g")).state);add(sub)
  assertEquals("h2",s.orders.single().lotId);assertEquals(500L,s.orders.single().totalXaf);assertEquals(1000L,Commerce.availableOffer(s,s.offers.first()));assertEquals(1000L,Commerce.availableOffer(s,s.offers.last()));assertFalse(NativeExchange.contractCurrent(s,s.nativeContracts.single()));assertTrue(Agriculture.apply(s,sub).duplicate)
  add(FarmCommand("part","order.partial","f","r",quantity=400,reference="LIV",expectedVersion=2));assertNull(Agriculture.apply(s,sub.copy(id="sub2",expectedVersion=3)).state)
  add(FarmCommand("rem","order.cancelRemainder","f","r",reference="ANN",expectedVersion=3));assertEquals(1600L,NativeExchange.remainingDemand(s,s.nativeDemands.single()));assertEquals(1600L,Commerce.availableOffer(s,s.offers.last()));assertTrue(NativeLocalRecovery.verify(s))
 }
}
