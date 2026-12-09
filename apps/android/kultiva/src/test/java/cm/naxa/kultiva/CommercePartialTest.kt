package cm.naxa.kultiva
import org.junit.Assert.*
import org.junit.Test
class CommercePartialTest {
 @Test fun remainderAndClose(){
 var s=FarmState(farms=listOf(FarmRecord("f","Ferme","individual")),events=listOf(FarmEvent("h","f","cy","harvest","2026-12-01","R",10000,"g")),offers=listOf(OfferRecord("o","f","h","Maïs",8000,1000)),orders=listOf(OrderRecord("r","f","o","h","A",6000,6000)))
 val p=FarmCommand("p","order.partial","f","r",quantity=2000,reference="L1",expectedVersion=1)
 s=Agriculture.apply(s,p).state!!;assertEquals(2000L,Commerce.deliveredG(s.orders.single()));assertEquals(1,Commerce.twin(s,"f")!!.deliveredOrders);assertEquals(1,Commerce.twin(s,"f")!!.reservedOrders);assertEquals(2000L,Commerce.availableOffer(s,s.offers.single()))
 val c=FarmCommand("c","order.cancelRemainder","f","r",reference="R",expectedVersion=2)
 s=Agriculture.apply(s,c).state!!;assertTrue(Agriculture.apply(s,c).duplicate);assertEquals(6000L,Commerce.availableOffer(s,s.offers.single()))
 s=Agriculture.apply(s,FarmCommand("e","offer.close","f","o",reference="F",expectedVersion=2)).state!!;assertEquals(8000L,Commerce.availableLot(s,"f","h"));assertEquals("2000",Commerce.twin(s,"f")!!.deliveredValueXaf);assertEquals(1,Commerce.twin(s,"f")!!.deliveredOrders);assertEquals(0,Commerce.twin(s,"f")!!.reservedOrders)
 }
}
