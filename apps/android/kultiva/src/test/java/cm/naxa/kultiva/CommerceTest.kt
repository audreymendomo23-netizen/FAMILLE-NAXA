package cm.naxa.kultiva
import org.junit.Assert.*
import org.junit.Test
class CommerceTest {
    private val f=FarmCommand("f0","farm.create","f","f",name="Ferme",structure="individual")
    private val p=FarmCommand("p0","plot.create","f","p",name="P",areaM2=1000)
    private val c=FarmCommand("c0","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01")
    private val h=FarmCommand("h0","event.record","f","h",name="Récolte",cycleId="c",date="2026-12-09",type="harvest",quantity=25000,unit="g")
    private val o=FarmCommand("o0","offer.create","f","o",name="Maïs",quantity=20000,lotId="h",priceXafPerKg=500)
    private val r=FarmCommand("r0","order.reserve","f","r",quantity=10000,expectedVersion=1,offerId="o",buyerAlias="Test")
    private val d=FarmCommand("d0","order.deliver","f","r",expectedVersion=1,reference="LIV-1")
    private fun seed()=listOf(f,p,c,h).fold(FarmState()){s,x->Agriculture.apply(s,x).state!!}
    private fun offered()=Agriculture.apply(seed(),o).state!!
    private fun reserved()=Agriculture.apply(offered(),r).state!!
    @Test fun allocation(){val s=offered();assertEquals(5000L,Commerce.availableLot(s,"f","h")?:-1L);assertEquals("INVALID_OFFER",Agriculture.apply(s,o.copy(id="other",entityId="other")).reason);assertNull(Commerce.availableLot(s,"other","h"))}
    @Test fun reserve(){val s=reserved();assertEquals(5000L,s.orders.single().totalXaf);assertEquals("VERSION_CONFLICT",Agriculture.apply(s,r.copy(id="r1",entityId="r2")).reason);assertEquals("INSUFFICIENT_OR_INVALID_QUANTITY",Agriculture.apply(s,r.copy(id="r1",entityId="r2",expectedVersion=2,quantity=11000)).reason)}
    @Test fun money(){assertNull(Commerce.total(1,1));assertNull(Commerce.total(9007199254740991,1001));assertEquals(500L,Commerce.total(1000,500)?:-1L)}
    @Test fun replay(){val s=reserved();assertTrue(Agriculture.apply(s,r).duplicate);assertEquals("EVENT_ID_COLLISION",Agriculture.apply(s,r.copy(quantity=1)).reason)}
    @Test fun delivery(){val s=reserved();assertEquals("DELIVERY_REFERENCE_REQUIRED",Agriculture.apply(s,d.copy(reference="")).reason);val next=Agriculture.apply(s,d).state!!;assertEquals("delivered",next.orders.single().state);assertEquals("unverified",next.orders.single().paymentState);assertEquals(10000L,Commerce.availableOffer(next,next.offers.single())?:-1L);assertEquals("5000",Commerce.twin(next,"f")!!.deliveredValueXaf)}
    @Test fun cancellation(){val s=reserved();val next=Agriculture.apply(s,FarmCommand("x","order.cancel","f","r",expectedVersion=1)).state!!;assertEquals(20000L,Commerce.availableOffer(next,next.offers.single())?:-1L);assertEquals("ORDER_EXISTS",Agriculture.apply(s,FarmCommand("y","offer.cancel","f","o",expectedVersion=2)).reason)}
}
