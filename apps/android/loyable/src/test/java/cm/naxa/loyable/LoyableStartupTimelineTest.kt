package cm.naxa.loyable

import org.junit.Assert.*
import org.junit.Test

class LoyableStartupTimelineTest {
 @Test fun refinedSequence(){
  val t=LoyableStartupTimeline
  assertEquals(2000,t.TOTAL_MS)
  assertEquals("naxa-sticker-logo.png",t.BRAND_ASSET)
  assertEquals("loyable-tenant-wordmark.png",t.PRODUCT_ASSET)
  assertEquals(0f,t.brandAlpha(0f),.001f)
  assertEquals(1f,t.brandAlpha(400f),.001f)
  assertEquals(0f,t.productAlpha(400f),.001f)
  assertTrue(t.brandAlpha(800f)>0f)
  assertTrue(t.productAlpha(800f)>0f)
  assertEquals(0f,t.brandAlpha(900f),.001f)
  assertEquals(1f,t.productAlpha(1200f),.001f)
  assertEquals(1f,t.productAlpha(1640f),.001f)
  assertEquals(1f,t.overlayAlpha(1640f),.001f)
  assertTrue(t.overlayAlpha(1820f) in 0.01f..0.99f)
  assertEquals(0f,t.overlayAlpha(2000f),.001f)
  for(ms in 0..2000){
   val v=ms.toFloat()
   assertTrue(t.brandAlpha(v) in 0f..1f)
   assertTrue(t.productAlpha(v) in 0f..1f)
   assertTrue(t.brandScale(v) in .969f..1.001f)
   assertTrue(t.productScale(v) in .969f..1.001f)
  }
 }
}
