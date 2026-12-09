package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
class NativeLocalRecoveryTest{
 @Test fun hundredOperationsAndTamperedSnapshot(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f1","farm.create","f","f",name="Ferme",structure="individual"))
  add(FarmCommand("p1","plot.create","f","p",name="P",areaM2=100))
  add(FarmCommand("c1","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  repeat(97){i->add(FarmCommand("e"+i,"event.record","f","e"+i,cycleId="c",type="observation",name="Observation "+i,date="2026-12-02"))}
  assertEquals(100,s.outbox.size);assertTrue(NativeLocalRecovery.verify(Json.decodeFromString<FarmState>(Json.encodeToString(s))))
  assertTrue(Agriculture.apply(s,s.outbox.last()).duplicate)
  assertFalse(NativeLocalRecovery.verify(s.copy(plots=s.plots.map{it.copy(areaM2=999)})))
  assertFalse(NativeLocalRecovery.verify(s.copy(outbox=s.outbox+s.outbox.first())))
  assertFalse(NativeLocalRecovery.backup(s)!!.remoteConfirmed)
 }
}
