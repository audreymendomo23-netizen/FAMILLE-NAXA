package cm.naxa.loyable

import org.junit.Assert.*
import org.junit.Test

class LoyableStartupTimelineTest {
 @Test fun originalSequence(){
  val t=LoyableStartupTimeline
  assertEquals(2000,t.TOTAL_MS)
  assertEquals(0f,t.brandAlpha(0f),0.001f)
  assertEquals(1f,t.brandAlpha(400f),0.001f)
  assertEquals(0f,t.productAlpha(400f),0.001f)
  assertEquals(0f,t.brandAlpha(800f),0.001f)
  assertEquals(1f,t.productAlpha(1200f),0.001f)
  assertEquals(0f,t.productAlpha(1650f),0.001f)
  assertEquals(1f,t.overlayAlpha(1650f),0.001f)
  assertEquals(0f,t.overlayAlpha(2000f),0.001f)
 }
}
