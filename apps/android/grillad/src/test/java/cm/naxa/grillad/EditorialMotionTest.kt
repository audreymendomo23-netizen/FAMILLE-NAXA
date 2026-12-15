package cm.naxa.grillad

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class EditorialMotionTest {
 @Test fun editorialParallaxIsReversibleAndBounded() {
  assertEquals(0f,grilladEditorialParallax(0f,300f),.001f)
  assertEquals(0f,grilladEditorialParallax(-40f,300f),.001f)
  assertEquals(6f,grilladEditorialParallax(50f,300f),.001f)
  assertEquals(18f,grilladEditorialParallax(150f,300f),.001f)
  assertEquals(18f,grilladEditorialParallax(10000f,300f),.001f)
  assertEquals(6f,grilladEditorialParallax(50f,300f),.001f)
  assertEquals(0f,grilladEditorialParallax(100f,0f),.001f)
  assertEquals(0f,grilladEditorialParallax(100f,-1f),.001f)
 }
 @Test fun decorativeMotionRespectsDeviceAndFocus() {
  assertTrue(grilladDecorativeMotionAllowed(true,true,false))
  assertFalse(grilladDecorativeMotionAllowed(false,true,false))
  assertFalse(grilladDecorativeMotionAllowed(true,false,false))
  assertFalse(grilladDecorativeMotionAllowed(true,true,true))
 }
}
