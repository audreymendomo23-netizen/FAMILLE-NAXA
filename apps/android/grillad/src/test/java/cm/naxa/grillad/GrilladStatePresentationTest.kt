package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test
class GrilladStatePresentationTest{
 @Test fun cashPreviewNeverInventsOrOverflows(){
  assertEquals(0L,grilladCashDifference(1000L,"1000")!!)
  assertEquals(-100L,grilladCashDifference(1000L,"900")!!)
  assertEquals(100L,grilladCashDifference(1000L,"1100")!!)
  assertNull(grilladCashDifference(null,"1000"))
  assertNull(grilladCashDifference(1000L,"-1"))
  assertNull(grilladCashDifference(1000L,""))
  assertNull(grilladCashDifference(Long.MIN_VALUE,"1"))
 }
 @Test fun heroTargetsAdaptToViewport(){
  assertEquals(288,grilladHeroHeightDp(800))
  assertEquals(352,grilladHeroHeightDp(800,true))
  assertEquals(112,grilladHeroHeightDp(400,landscape=true))
  assertEquals(330,grilladHeroHeightDp(1200))
 }
}
