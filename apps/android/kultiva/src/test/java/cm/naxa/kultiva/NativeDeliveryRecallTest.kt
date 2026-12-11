package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeDeliveryRecallTest{
 @Test fun deliveryLedgerAndRecallBlocksNextMovement(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="Ferme",structure="individual"))
  add(FarmCommand("g","farm.create","g","g",name="Autre",structure="individual"))
  add(FarmCommand("p","plot.create","f","p",name="P",areaM2=100))
  add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("h","event.record","f","h",cycleId="c",date="2026-12-02",name="Récolte",type="harvest",quantity=10000,unit="g"))
  add(FarmCommand("o","offer.create","f","o",lotId="h",name="Maïs",quantity=10000,priceXafPerKg=500))
  add(FarmCommand("b","order.reserve","f","b",offerId="o",buyerAlias="Client",quantity=6000,expectedVersion=1))
  val post=FarmCommand("E1","ledger.delivery","f","E1",plotId="b",date="2026-12-03",reference="E1",name="RECEIVABLE",type="SALES")
  assertNull(Agriculture.apply(s,post).state)
  add(FarmCommand("d1","order.partial","f","b",quantity=2000,reference="D1",expectedVersion=1))
  assertNull(Agriculture.apply(s,post.copy(farmId="g")).state);add(post)
  assertNull(Agriculture.apply(s,post.copy(id="dup",entityId="dup",reference="dup")).state)
  assertEquals(mapOf("RECEIVABLE" to "1000","SALES" to "-1000"),NativeLedger.balances(s,"f"))
  val recall=FarmCommand("r","recall.hold","f","r",lotId="h",date="2026-12-03",name="Contrôle qualité",reference="R")
  assertNull(Agriculture.apply(s,recall.copy(farmId="g")).state);add(recall)
  val twin=checkNotNull(Commerce.twin(s,"f"));assertEquals(1,twin.blockedReservedOrders);assertEquals("Examiner les commandes bloquées par un rappel",twin.next);assertEquals(0,Commerce.twin(s,"g")!!.blockedReservedOrders)
  assertEquals(0L,Commerce.availableLot(s,"f","h"));assertEquals(0L,Commerce.availableOffer(s,s.offers.first()))
  assertNull(Agriculture.apply(s,FarmCommand("d2","order.partial","f","b",quantity=4000,reference="D2",expectedVersion=2)).state)
  assertNull(Agriculture.apply(s,FarmCommand("batch","factory.batch.create","f","batch",lotId="h",name="Farine",date="2026-12-03",reference="B",studioValue=100,studioSecond=90)).state)
  assertEquals("unverified",s.orders.first().paymentState);assertTrue(NativeLocalRecovery.verify(s))
 }
}
