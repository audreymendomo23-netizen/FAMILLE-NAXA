package cm.naxa.loyable

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LivingMotionTest {
 @Test fun editorialPhotosUseThirtyFivePercentWithinWideScreenLimit(){
  assertEquals(224,livingHeroHeightDp(640))
  assertEquals(280,livingHeroHeightDp(800))
  assertEquals(400,livingHeroHeightDp(1800))
 }
 @Test fun gaugesDoNotInventValues(){
  assertEquals(.8125f,livingReportFraction(650_000,800_000)!!,0.00001f)
  assertEquals(0f,livingReportFraction(0,3)!!,0.00001f)
  assertNull(livingReportFraction(0,0))
  assertNull(livingReportFraction(5,3))
 }
 @Test fun onlyCanonicalMaintenanceStagesAdvance(){
  assertEquals(1 to 6,livingMaintenanceStage("received"))
  assertEquals(4 to 6,livingMaintenanceStage("in_progress"))
  assertEquals(6 to 6,livingMaintenanceStage("closed"))
  listOf("clarification_requested","rework_requested","awaiting_landlord_reactivation","").forEach{assertNull(livingMaintenanceStage(it))}
 }

 @Test fun disabledMotionAlwaysSnaps(){
  listOf(0,120,240,300,1250).forEach{assertEquals(0,livingMotionDuration(false,it))}
 }
 @Test fun enabledMotionUsesRequestedNonNegativeDuration(){
  listOf(0,120,240,300,1250).forEach{assertEquals(it,livingMotionDuration(true,it))}
  assertEquals(0,livingMotionDuration(true,-1))
 }
}
