package cm.naxa.grillad

import org.junit.Assert.*
import org.junit.Test

class GrilladGarnishBasketTest {
 @Test fun ownerGarnishBoundsAreExplicitAndBounded(){
  assertTrue(GrilladGarnishBounds("0","1").valid())
  assertTrue(GrilladGarnishBounds("1","100").valid())
  for(pair in listOf("" to "1","-1" to "1","2" to "1","0" to "0","0" to "101","1.5" to "2","0" to "999999999999"))assertFalse(GrilladGarnishBounds(pair.first,pair.second).valid())
 }
 @Test fun invalidPriceCannotDisplayPartialTotal(){
  val valid=GrilladBasketDraftLine("main",3500,3,"1")
  for(price in listOf(0L,-1L,1_000_000_001L,Long.MAX_VALUE)){
   val invalid=GrilladBasketDraftLine("side",price,3,"1")
   val summary=grilladBasketSummary(listOf(valid,invalid))
   assertNull(summary.total)
   assertFalse(summary.valid)
  }
 }
 @Test fun onlyValidGrilladeQuantityCanStartGarnishBasket(){
  for(family in listOf("Porc","Poulet","Poisson","Brochettes","Omelettes")){
   assertEquals(2L,grilladGarnishStarterQuantity(family,"2",3,3500))
  }
  assertNull(grilladGarnishStarterQuantity("Accompagnements","1",3,500))
  assertNull(grilladGarnishStarterQuantity("Autre","1",3,500))
  for(q in listOf("","0","-1","2.5","4","1000001"))assertNull(grilladGarnishStarterQuantity("Poisson",q,3,3500))
  assertNull(grilladGarnishStarterQuantity("Poisson","1",0,3500))
  assertNull(grilladGarnishStarterQuantity("Poisson","1",3,0))
 }
 @Test fun existingBasketAndIndependentGarnishAmountsRemainIntact(){
  val state=GrilladBasketDraftState()
  state.qty["fish"]="2"
  state.qty["miondo"]="3"
  state.received="1000"
  state.startGarnish("fish",1)
  assertEquals("2",state.qty["fish"])
  assertEquals("3",state.qty["miondo"])
  assertEquals("1000",state.received)
  assertEquals("Accompagnements",state.family)
  assertTrue(state.open)
  val total=grilladBasketSummary(listOf(
   GrilladBasketDraftLine("fish",3500,5,state.qty["fish"].orEmpty()),
   GrilladBasketDraftLine("miondo",200,3,state.qty["miondo"].orEmpty())))
  assertEquals(7600L,total.total)
  assertTrue(total.valid)
  state.reserved("event")
  assertThrows(IllegalStateException::class.java){state.startGarnish("fish",1)}
  assertTrue(state.confirmed("event"))
  assertTrue(state.qty.isEmpty())
 }
 @Test fun stockAndPriceRemainGuardedByExistingBasket(){
  assertFalse(grilladBasketSummary(listOf(GrilladBasketDraftLine("side",200,1,"2"))).valid)
  assertFalse(grilladBasketSummary(listOf(GrilladBasketDraftLine("side",0,1,"1"))).valid)
  val state=GrilladBasketDraftState()
  state.startGarnish("fish",2)
  assertEquals("2",state.qty["fish"])
  assertFalse(state.qty.containsKey("side"))
 }
}
