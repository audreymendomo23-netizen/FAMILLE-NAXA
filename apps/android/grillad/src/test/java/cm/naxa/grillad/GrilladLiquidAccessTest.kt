package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test

class GrilladLiquidAccessTest {
 @Test fun everyExistingStageHasABoundedDecorativeTarget(){
  val stages=listOf("login","invite","first_use","recovery","v2-proof","v2-setup","v2-review")
  val targets=stages.map(::grilladLiquidTarget)
  assertEquals(stages.size,targets.distinct().size)
  assertTrue(targets.all{it in 0.2f..0.8f})
  assertEquals(grilladLiquidTarget("login"),grilladLiquidTarget("unknown"),.0001f)
 }
 @Test fun waveReturnsToRestAndIsBounded(){
  assertEquals(.09f,grilladLiquidBulge(0f),.0001f)
  assertEquals(.09f,grilladLiquidBulge(1f),.0001f)
  assertEquals(.23f,grilladLiquidBulge(.5f),.0001f)
  assertEquals(grilladLiquidBulge(0f),grilladLiquidBulge(-1f),.0001f)
  assertEquals(grilladLiquidBulge(1f),grilladLiquidBulge(2f),.0001f)
 }
}
