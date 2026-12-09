package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeFactoryTest {
 @Test fun transformationConservesSharedStock(){
  var s=FarmState(farms=listOf(FarmRecord("f","F","individual")),events=listOf(FarmEvent("h","f","c","harvest","2026-12-01","R",10000,"g")),offers=listOf(OfferRecord("o","f","h","Maïs",4000,1000)))
  val b=FarmCommand("b","factory.batch.create","f","b",name="Farine",lotId="h",date="2026-12-02",reference="R",studioValue=5000,studioSecond=4000)
  s=Agriculture.apply(s,b).state!!;assertEquals(1000L,Commerce.availableLot(s,"f","h"));assertTrue(Agriculture.apply(s,b).duplicate)
  assertNull(Agriculture.apply(s,b.copy(id="b2",entityId="b2")).state)
  assertNull(Agriculture.apply(s,FarmCommand("o2","offer.create","f","o2",name="Maïs",lotId="h",quantity=2000,priceXafPerKg=1000)).state)
  s=Agriculture.apply(s,FarmCommand("r","factory.batch.review","f","b",date="2026-12-03",type="released_declared",reference="R",expectedVersion=1)).state!!
  s=Agriculture.apply(s,FarmCommand("hold","factory.batch.hold","f","b",date="2026-12-04",reference="R",expectedVersion=2)).state!!
  assertEquals("held",s.nativeBatches.single().quality)
 }
}
