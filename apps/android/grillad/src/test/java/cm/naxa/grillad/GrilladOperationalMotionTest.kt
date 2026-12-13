package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test

class GrilladOperationalMotionTest{
 @Test fun connectTimelineOnlyRecognizesContractualStages(){
  assertEquals(0,grilladConnectStageIndex("submitted"))
  assertEquals(4,grilladConnectStageIndex("handed"))
  assertNull(grilladConnectStageIndex("refused"))
  assertNull(grilladConnectStageIndex("cancelled"))
  assertNull(grilladConnectStageIndex("delivered"))
  assertEquals("Statut indisponible",grilladConnectStageLabel("unknown"))
 }
 @Test fun barRatiosAreBoundedAndDoNotInventMissingValues(){
  assertNull(grilladRelativeBar(null,10))
  assertNull(grilladRelativeBar(0,0))
  assertNull(grilladRelativeBar(-1,10))
  assertEquals(.5f,grilladRelativeBar(5,10)!!,.0001f)
  assertEquals(1f,grilladRelativeBar(Long.MAX_VALUE,Long.MAX_VALUE)!!,.0001f)
 }
}
