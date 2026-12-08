package cm.naxa.loyable

import org.junit.Assert.*
import org.junit.Test

class LampReferenceTest {
 @Test fun timingsFromReference(){
  assertEquals(267,LampReference.OFF_MS)
  assertEquals(100,LampReference.BLACK_MS)
  assertEquals(233,LampReference.NIGHT_MS)
  assertEquals(600,LampReference.OFF_MS+LampReference.BLACK_MS+LampReference.NIGHT_MS)
  assertEquals(333,LampReference.DAY_MS)
  assertEquals(700,LampReference.CORD_MS)
 }
 @Test fun photometricCurvesPreserveSamples(){
  assertEquals(.274f,LampReference.extinction.transform(1f/8f),.0001f)
  assertEquals(.664f,LampReference.extinction.transform(4f/8f),.0001f)
  assertEquals(.984f,LampReference.extinction.transform(7f/8f),.0001f)
  assertEquals(.53f,LampReference.recovery.transform(2f/7f),.0001f)
  assertEquals(.496f,LampReference.daylight.transform(.5f),.0001f)
  for(curve in listOf(LampReference.extinction,LampReference.recovery,LampReference.daylight)){
   assertEquals(0f,curve.transform(0f),.0001f)
   assertEquals(1f,curve.transform(1f),.0001f)
   var previous=0f
   for(i in 0..1000){
    val alpha=curve.transform(i/1000f)
    assertTrue(alpha in 0f..1f)
    assertTrue(alpha+.00001f>=previous)
    previous=alpha
   }
  }
 }
}
