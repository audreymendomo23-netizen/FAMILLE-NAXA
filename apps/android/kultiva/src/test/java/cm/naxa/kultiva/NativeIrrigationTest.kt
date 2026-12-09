package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeIrrigationTest{
 @Test fun irrigationScopeAndReplay(){
  val d="2026-12-09"
  var s=Agriculture.apply(FarmState(),FarmCommand("f","farm.create","f","f",name="F",structure="individual")).state!!
  s=Agriculture.apply(s,FarmCommand("p","plot.create","f","p",name="P",areaM2=100)).state!!
  s=Agriculture.apply(s,FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date=d)).state!!
  val cmd=FarmCommand("w","native.irrigation","f","w",cycleId="c",date=d,reference="R",studioValue=1000)
  val n=Agriculture.apply(s,cmd).state!!
  assertEquals(1000L,n.nativeWater.first().ml)
  assertTrue(Agriculture.apply(n,cmd).duplicate)
  assertNull(Agriculture.apply(s,cmd.copy(farmId="other")).state)
  assertNull(Agriculture.apply(s,cmd.copy(studioValue=-1)).state)
  assertEquals(s.events,n.events)
 }
}
