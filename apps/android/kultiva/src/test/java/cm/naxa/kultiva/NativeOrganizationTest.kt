package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeOrganizationTest {
 private fun seed()=FarmState(farms=listOf(FarmRecord("f","F","cooperative"),FarmRecord("g","G","individual")))
 private fun step(s:FarmState,c:FarmCommand)=Agriculture.apply(s,c).state!!
 @Test fun membershipAndPledge(){
  var s=step(seed(),FarmCommand("a","org.group.create","f","c",name="Coop",studioValue=1))
  val m=FarmCommand("b","org.member.add","f","m",plotId="c",name="A",reference="R")
  s=step(s,m);assertTrue(Agriculture.apply(s,m).duplicate)
  s=step(s,FarmCommand("p","org.pledge.create","f","p",plotId="m",name="Semences",date="2026-12-10",studioValue=2000))
  s=step(s,FarmCommand("s","org.member.suspend","f","m",date="2026-12-09",reference="R",expectedVersion=1))
  s=step(s,m.copy(id="b2",entityId="m2",name="B"))
  assertNull(Agriculture.apply(s,FarmCommand("r","org.member.restore","f","m",date="2026-12-10",reference="R",expectedVersion=2)).state)
  s=step(s,FarmCommand("pc","org.pledge.cancel","f","p",reference="R",expectedVersion=1))
  assertEquals("0",NativeOrganization.pledged(s,"f","c"))
  assertEquals(s,Json.decodeFromString<FarmState>(Json.encodeToString(s)))
 }
 @Test fun bookingOverlapAndMaintenance(){
  var s=step(seed(),FarmCommand("e","org.equipment.create","f","e",name="Tracteur",reference="R"))
  val r=FarmCommand("b","org.equipment.reserve","f","b",plotId="e",name="A",date="2026-12-09",crop="2026-12-10")
  s=step(s,r);assertNull(Agriculture.apply(s,r.copy(id="x",entityId="x")).state)
  assertNull(Agriculture.apply(s,r.copy(id="y",entityId="y",farmId="g")).state)
  val hold=FarmCommand("h","org.equipment.hold","f","e",reference="R",expectedVersion=1)
  assertNull(Agriculture.apply(s,hold).state)
  s=step(s,FarmCommand("ret","org.equipment.complete","f","b",reference="R",expectedVersion=1))
  s=step(s,hold);assertTrue(s.nativeEquipment.single().maintenance);assertNull(Agriculture.apply(s,r.copy(id="z",entityId="z")).state)
 }
}
