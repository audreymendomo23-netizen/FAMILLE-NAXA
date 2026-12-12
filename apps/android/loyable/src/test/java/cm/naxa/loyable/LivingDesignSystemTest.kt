package cm.naxa.loyable

import org.junit.Test
import org.junit.Assert.*

class LivingDesignSystemTest {
 @Test fun headerReservesBrandSpaceAtNarrowWidthsAndLargeFont(){
  assertFalse(livingHeaderSingleRow(288f,1f))
  assertFalse(livingHeaderSingleRow(359f,1f))
  assertFalse(livingHeaderSingleRow(479f,1f))
  assertTrue(livingHeaderSingleRow(480f,1f))
  assertTrue(livingHeaderSingleRow(640f,1.25f))
  assertFalse(livingHeaderSingleRow(840f,1.3f))
 }
 @Test fun columnsFollowAvailableSpaceAndReadableFontScale(){
  assertEquals(1,livingMetricColumns(320f,1f))
  assertEquals(1,livingMetricColumns(359f,1f))
  assertEquals(2,livingMetricColumns(360f,1f))
  assertEquals(2,livingMetricColumns(639f,1f))
  assertEquals(3,livingMetricColumns(640f,1f))
  assertEquals(3,livingMetricColumns(840f,1.25f))
  assertEquals(1,livingMetricColumns(840f,1.3f))
  assertEquals(1,livingMetricColumns(390f,2f))
 }
 @Test fun missingAndInvalidValuesNeverBecomeFakeProgress(){
  assertNull(livingQualifiedProgress(null,0.5f))
  assertNull(livingQualifiedProgress(" ",0.5f))
  assertNull(livingQualifiedProgress("50",null))
  assertNull(livingQualifiedProgress("50",Float.NaN))
  assertNull(livingQualifiedProgress("50",Float.POSITIVE_INFINITY))
  assertNull(livingQualifiedProgress("50",-0.01f))
  assertNull(livingQualifiedProgress("50",1.01f))
 }
 @Test fun validZeroAndCompleteValuesAreNotTreatedAsMissing(){
  assertEquals(0f,requireNotNull(livingQualifiedProgress("0",0f)),0f)
  assertEquals(0.42f,requireNotNull(livingQualifiedProgress("42",0.42f)),0f)
  assertEquals(1f,requireNotNull(livingQualifiedProgress("100",1f)),0f)
 }
 @Test fun destinationGridPrioritizesSmallScreenAndLargeText(){
  assertEquals(1,livingDestinationColumns(319f,1.0f))
  assertEquals(2,livingDestinationColumns(320f,1.0f))
  assertEquals(2,livingDestinationColumns(720f,1.3f))
  assertEquals(1,livingDestinationColumns(720f,1.5f))
 }
}
