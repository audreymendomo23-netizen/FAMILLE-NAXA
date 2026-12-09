package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeNurseryTest {
 @Test fun conserveAndReplay(){
  var s=FarmState(farms=listOf(FarmRecord("f","Farm","individual")),cycles=listOf(CycleRecord("c","f","p","Maïs","2026-12-01")))
  val create=FarmCommand("e","native.nursery","f","n",crop="Maïs",reference="Lot",date="2026-12-02",studioValue=100)
  s=Agriculture.apply(s,create).state!!
  val loss=FarmCommand("l","native.nursery.loss","f","n",date="2026-12-03",reference="R",type="mortality",studioValue=10,expectedVersion=1)
  s=Agriculture.apply(s,loss).state!!;assertTrue(Agriculture.apply(s,loss).duplicate)
  val move=FarmCommand("m","native.nursery.move","f","n",cycleId="c",date="2026-12-04",reference="R",studioValue=40,expectedVersion=2)
  s=Agriculture.apply(s,move).state!!;assertEquals(50L,s.nativeNurseries.single().remaining)
  assertNull(Agriculture.apply(s,move.copy(id="m2",expectedVersion=3,studioValue=51)).state)
  assertNull(Agriculture.apply(s,move.copy(id="m3",farmId="other",expectedVersion=3)).state)
  assertNull(Agriculture.apply(s,FarmCommand("close","cycle.close","f","c",date="2026-12-03",expectedVersion=1)).state)
  assertEquals(s,Json.decodeFromString<FarmState>(Json.encodeToString(s)))
 }
}
