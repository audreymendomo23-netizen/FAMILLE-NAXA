package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test

class GrilladCommercePresentationTest{
 @Test fun searchIsAccentAndCaseInsensitive(){
  assertTrue(grilladMatchesItem("Poulet braisé","Poulet"," BRAISE ",null))
  assertTrue(grilladMatchesItem("Filet","Poisson","poisson",null))
  assertFalse(grilladMatchesItem("Poulet","Poulet","porc",null))
 }
 @Test fun familyFilterCombinesWithSearchWithoutChangingItems(){
  assertTrue(grilladMatchesItem("Brochettes","Porc","brochettes","Porc"))
  assertFalse(grilladMatchesItem("Brochettes","Porc","brochettes","Poulet"))
  assertTrue(grilladMatchesItem("Brochettes","Porc","",null))
 }
 @Test fun indicativeTotalsAreExactOrUnavailable(){
  assertEquals(1500L,grilladIndicativeTotal("3",500L))
  assertEquals(0L,grilladIndicativeTotal("0",500L))
  assertNull(grilladIndicativeTotal("",500L))
  assertNull(grilladIndicativeTotal("-1",500L))
  assertNull(grilladIndicativeTotal("1",null))
  assertNull(grilladIndicativeTotal("2",Long.MAX_VALUE))
 }
 @Test fun basketDraftChecksStockCountAndOverflow(){
  fun line(n:String,price:Long=500,remaining:Long=10,id:String="a")=GrilladBasketDraftLine(id,price,remaining,n)
  assertEquals(GrilladBasketSummary(1500L,2,true),grilladBasketSummary(listOf(line("1"),line("2",id="b"))))
  assertFalse(grilladBasketSummary(listOf(line("11"))).valid)
  assertFalse(grilladBasketSummary(listOf(line("-1"))).valid)
  assertFalse(grilladBasketSummary(List(21){line("1",id=it.toString())}).valid)
  assertNull(grilladBasketSummary(listOf(line("2",Long.MAX_VALUE))).total)
  assertNull(grilladBasketSummary(listOf(line("1",Long.MAX_VALUE),line("1",1,id="b"))).total)
  assertFalse(grilladBasketSummary(emptyList()).valid)
 }
 @Test fun columnsUseAvailableSpaceAndLargeText(){
  assertEquals(1,grilladItemColumns(320f,1f))
  assertEquals(1,grilladItemColumns(359f,1f))
  assertEquals(2,grilladItemColumns(360f,1f))
  assertEquals(2,grilladItemColumns(480f,1f))
  assertEquals(3,grilladItemColumns(800f,1f))
  assertEquals(1,grilladItemColumns(1024f,1.5f))
 }
}
