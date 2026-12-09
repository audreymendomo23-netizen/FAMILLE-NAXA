package cm.naxa.kultiva
import org.junit.Assert.*
import org.junit.Test
class NativeCL02ParityTest{
 private fun seeded():FarmState{
  return listOf(FarmCommand("f","farm.create","f","f",name="F",structure="individual"),FarmCommand("g","farm.create","g","g",name="G",structure="individual"),FarmCommand("p","plot.create","f","p",name="P",areaM2=10),FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01")).fold(FarmState()){s,c->checkNotNull(Agriculture.apply(s,c).state)}
 }
 @Test fun demandReviewTenderCapacityAndReplay(){
  var s=seeded();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  val d=FarmCommand("d","exchange.demand","f","d",name="Maïs",buyerAlias="B",offerId="Centre",type="B2B",quantity=1000,crop="2026-12-10",date="2026-12-02",reference="D",structure="confirmed")
  assertNull(Agriculture.apply(s,d.copy(structure="")).state);add(d)
  add(FarmCommand("h","event.record","f","h",name="Récolte",cycleId="c",type="harvest",date="2026-12-02",quantity=2000,unit="g"))
  val q=FarmCommand("q","exchange.quote","f","q",plotId="d",lotId="h",name="Maïs",buyerAlias="B",quantity=600,priceXafPerKg=500,crop="2026-12-10",date="2026-12-03",reference="Q")
  assertNull(Agriculture.apply(s,q).state)
  val review=FarmCommand("rev","exchange.demandReview","f","d",date="2026-12-03",reference="R",structure="confirmed",expectedVersion=1)
  assertNull(Agriculture.apply(s,review.copy(farmId="g")).state);add(review);add(q);add(q.copy(id="q2",entityId="q2",reference="Q2"))
  val accept=FarmCommand("a","exchange.accept","f","q",lotId="order",offerId="offer",date="2026-12-04",reference="A",structure="confirmed",expectedVersion=1)
  add(accept);assertEquals(400L,NativeExchange.remainingDemand(s,s.nativeDemands.first()))
  val before=s;assertNull(Agriculture.apply(s,accept.copy(id="a2",entityId="q2",lotId="order2",offerId="offer2")).state);assertEquals(before,s)
  assertEquals("unverified",s.orders.single().paymentState);assertTrue(Agriculture.apply(s,accept).duplicate);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun coachInstallationFollowupHarvestSaleAndReadOnlyTwin(){
  var s=seeded();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("project","native.coach.create","personal","project",name="Projet",studioValue=1000))
  val link=FarmCommand("link","learningflow.coachLink","f","link",plotId="project",cycleId="c",date="2026-12-02",reference="L")
  assertNull(Agriculture.apply(s,link).state)
  for(i in 1..7)add(FarmCommand("advance"+i,"native.coach.advance","personal","project",expectedVersion=i,reference="R",type="land_checked"))
  assertNull(Agriculture.apply(s,link.copy(farmId="g")).state);add(link)
  add(FarmCommand("obs","event.record","f","obs",name="Suivi",cycleId="c",type="observation",date="2026-12-02"))
  add(FarmCommand("care","native.care","f","care",cycleId="c",date="2026-12-02",name="Maïs",reference="Observation",studioValue=2))
  add(FarmCommand("expense","event.record","f","expense",name="Charge",cycleId="c",type="expense",date="2026-12-02",quantity=100,unit="XAF"))
  add(FarmCommand("h","event.record","f","h",name="Récolte",cycleId="c",type="harvest",date="2026-12-03",quantity=2000,unit="g"))
  add(FarmCommand("offer","offer.create","f","offer",name="Maïs",quantity=1000,lotId="h",priceXafPerKg=500))
  add(FarmCommand("order","order.reserve","f","order",quantity=1000,expectedVersion=1,offerId="offer",buyerAlias="B"))
  add(FarmCommand("delivery","order.deliver","f","order",expectedVersion=1,reference="LIV"))
  val before=s;val v=checkNotNull(NativeLearningFlow.coachProgress(s,"f","project"));assertEquals(7,v.stage);assertEquals(1,v.observations);assertEquals(1,v.careCases);assertEquals("2000",v.harvestG);assertEquals("500",v.deliveredXaf);assertEquals("400",v.indicativeDifferenceXaf);assertFalse(v.automaticAdvance)
  assertEquals("500",Commerce.twin(s,"f")!!.deliveredValueXaf);assertEquals("0",Commerce.twin(s,"g")!!.deliveredValueXaf);assertNull(NativeLearningFlow.coachProgress(s,"g","project"));assertEquals(before,s);assertTrue(NativeLocalRecovery.verify(s))
 }
}
