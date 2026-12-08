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
 @Test fun columnsUseAvailableSpaceAndLargeText(){
  assertEquals(1,grilladItemColumns(320f,1f))
  assertEquals(2,grilladItemColumns(480f,1f))
  assertEquals(3,grilladItemColumns(800f,1f))
  assertEquals(1,grilladItemColumns(1024f,1.5f))
 }
}
