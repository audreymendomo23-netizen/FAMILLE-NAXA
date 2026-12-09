package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeSectorsTest {
 private fun seed()=FarmState(farms=listOf(FarmRecord("f","Ferme","individual"),FarmRecord("g","Autre","individual")))
 private fun step(s:FarmState,c:FarmCommand)=Agriculture.apply(s,c).state!!
 @Test fun herdAndFishConservation(){
  var s=seed();s=step(s,FarmCommand("h1","sector.herd.create","f","h",name="Troupeau",crop="Bovin",date="2026-12-01",studioValue=10))
  val e=FarmCommand("e","sector.herd.event","f","h",date="2026-12-03",type="death",reference="R",studioValue=2,expectedVersion=1)
  s=step(s,e);assertEquals(8L,s.nativeHerds.single().count);assertTrue(Agriculture.apply(s,e).duplicate)
  assertNull(Agriculture.apply(s,e.copy(id="e2",expectedVersion=2,studioValue=9)).state)
  assertNull(Agriculture.apply(s,e.copy(id="e3",farmId="g",expectedVersion=2)).state)
  assertNull(Agriculture.apply(s,e.copy(id="e4",date="2026-12-02",expectedVersion=2)).state)
  s=step(s,FarmCommand("p1","sector.pond.create","f","p",name="Bassin",areaM2=20))
  s=step(s,FarmCommand("f1","sector.fish.create","f","fish",plotId="p",crop="Tilapia",date="2026-12-01",studioValue=100))
  val close=FarmCommand("cl","sector.fish.close","f","fish",date="2026-12-05",expectedVersion=1)
  assertNull(Agriculture.apply(s,close).state)
  s=step(s,FarmCommand("fh","sector.fish.event","f","fish",date="2026-12-04",type="harvest",reference="R",studioValue=100,expectedVersion=1))
  s=step(s,close.copy(expectedVersion=2));assertEquals("2026-12-05",s.nativeFish.single().end)
  assertEquals(s,Json.decodeFromString<FarmState>(Json.encodeToString(s)))
 }
 @Test fun financeScopeAndLock(){
  val c=FarmCommand("fin","sector.finance.record","f","j",date="2026-12-01",type="income",reference="Facture A",studioValue=1000)
  var s=step(seed(),c);assertNull(Agriculture.apply(s,c.copy(id="fin2",entityId="j2",reference="facture a")).state)
  s=step(s,FarmCommand("lock","sector.finance.lock","f","j",date="2026-12-02",reference="R",expectedVersion=1))
  assertTrue(s.nativeFinance.single().locked);assertEquals("1000",NativeSectors.financeTotals(s,"f")["income"]);assertEquals("0",NativeSectors.financeTotals(s,"g")["income"])
 }
}
