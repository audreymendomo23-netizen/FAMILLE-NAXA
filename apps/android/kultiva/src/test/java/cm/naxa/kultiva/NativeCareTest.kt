package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeCareTest{
 @Test fun scopeAndAbstention(){
  val d="2026-12-09"
  var s=Agriculture.apply(FarmState(),FarmCommand("f","farm.create","f","f",name="F",structure="individual")).state!!
  s=Agriculture.apply(s,FarmCommand("p","plot.create","f","p",name="P",areaM2=100)).state!!
  s=Agriculture.apply(s,FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date=d)).state!!
  val cmd=FarmCommand("o","native.care","f","o",cycleId="c",date=d,name="Maïs",reference="Taches",studioValue=4)
  val n=Agriculture.apply(s,cmd).state!!
  assertNull(n.nativeCare.first().diagnosis);assertTrue(Agriculture.apply(n,cmd).duplicate)
  assertNull(Agriculture.apply(s,cmd.copy(farmId="other")).state);assertNull(Agriculture.apply(s,cmd.copy(studioValue=6)).state)
 }
}
