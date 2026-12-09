package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeFieldTest {
 @Test fun individualInventoryHealthAndPondChronology(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"))
  add(FarmCommand("h","sector.herd.create","f","h",name="H",crop="Bovin",date="2026-12-01",studioValue=2))
  val animal=FarmCommand("a","field.animal","f","a",plotId="h",date="2026-12-01",name="A1")
  assertNull(Agriculture.apply(s,animal.copy(farmId="g")).state);add(animal)
  assertNull(Agriculture.apply(s,animal.copy(id="dup",entityId="dup",name="a1")).state)
  add(animal.copy(id="b",entityId="b",name="A2"))
  assertNull(Agriculture.apply(s,animal.copy(id="excess",entityId="excess",name="A3")).state)
  val groupExit=FarmCommand("groupOut","sector.herd.event","f","h",date="2026-12-02",type="departure",studioValue=1,reference="X",expectedVersion=1)
  assertNull(Agriculture.apply(s,groupExit).state)
  add(FarmCommand("check","field.animalCheck","f","check",plotId="a",date="2026-12-02",type="observation",reference="O"))
  add(FarmCommand("hold","health.hold","f","hold",plotId="h",date="2026-12-02",crop="2026-12-04",type="quarantine",name="Q",reference="V"))
  val exit=FarmCommand("out","field.animalExit","f","a",date="2026-12-05",type="departure",reference="X",expectedVersion=1,studioValue=1)
  assertNull(Agriculture.apply(s,exit).state)
  add(exit.copy(type="death"));assertEquals(1L,s.nativeHerds.first().count);assertEquals("death",s.nativeAnimals.first().status)
  assertNull(Agriculture.apply(s,exit.copy(id="second")).state)
  add(FarmCommand("pond","sector.pond.create","f","pond",name="P",areaM2=10))
  add(FarmCommand("fish","sector.fish.create","f","fish",plotId="pond",crop="Tilapia",date="2026-12-01",studioValue=5))
  val water=FarmCommand("w1","field.water","f","w1",cycleId="fish",date="2026-12-03",reference="M1",studioValue=700,studioSecond=250,quantity=5000)
  assertNull(Agriculture.apply(s,water.copy(studioValue=1401)).state)
  assertNull(Agriculture.apply(s,water.copy(farmId="g")).state);add(water)
  add(water.copy(id="w2",entityId="w2",date="2026-12-05",studioValue=710,reference="M2"))
  assertEquals(10L,NativeField.pondTrend(s,"f","fish")?.phDelta)
  add(FarmCommand("harvest","sector.fish.event","f","fish",type="harvest",date="2026-12-04",reference="H",studioValue=5,expectedVersion=1))
  val close=FarmCommand("close","sector.fish.close","f","fish",date="2026-12-04",expectedVersion=2)
  assertNull(Agriculture.apply(s,close).state);add(close.copy(date="2026-12-05"))
  assertNull(Agriculture.apply(s,water.copy(id="late",entityId="late",date="2026-12-06")).state)
  assertTrue(NativeLocalRecovery.verify(s))
 }
}
