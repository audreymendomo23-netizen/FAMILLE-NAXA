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
 @Test fun columnsUseAvailableSpaceAndLargeText(){
  assertEquals(1,grilladItemColumns(320f,1f))
  assertEquals(1,grilladItemColumns(359f,1f))
  assertEquals(2,grilladItemColumns(360f,1f))
  assertEquals(2,grilladItemColumns(480f,1f))
  assertEquals(3,grilladItemColumns(800f,1f))
  assertEquals(1,grilladItemColumns(1024f,1.5f))
 }
}
