package cm.naxa.loyable

import org.junit.Assert.assertEquals
import org.junit.Test

class LivingMotionTest {
 @Test fun disabledMotionAlwaysSnaps(){
  listOf(0,120,240,300,1250).forEach{assertEquals(0,livingMotionDuration(false,it))}
 }
 @Test fun enabledMotionUsesRequestedNonNegativeDuration(){
  listOf(0,120,240,300,1250).forEach{assertEquals(it,livingMotionDuration(true,it))}
  assertEquals(0,livingMotionDuration(true,-1))
 }
}
