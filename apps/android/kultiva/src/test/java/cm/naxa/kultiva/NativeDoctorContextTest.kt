package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeDoctorContextTest {
 @Test fun contextPriorityAndPersistence(){
  val s=FarmState(cycles=listOf(CycleRecord("c","f","p","Maïs","2026-12-01")))
  val cmd=FarmCommand("e","native.care","f","obs",cycleId="c",name="Sujet",reference="Taches",date="2026-12-09",studioValue=2,careSpread="widespread",careOnset="recent",careWaterChange="no")
  val result=Agriculture.apply(s,cmd).state!!;val care=result.nativeCare.single()
  assertEquals("prompt_review",NativeStudio.carePriority(care.severity,care.spread));assertNull(care.diagnosis)
  assertEquals(result,Json.decodeFromString<FarmState>(Json.encodeToString(result)))
  assertTrue(Agriculture.apply(result,cmd).duplicate);assertNull(Agriculture.apply(s,cmd.copy(careSpread="invalid")).state)
  assertEquals("unknown",Json.decodeFromString<NativeCare>("""{"id":"x","farmId":"f","cycleId":"c","subject":"s","symptoms":"s","severity":1,"date":"2026-12-09"}""").spread)
 }
}
