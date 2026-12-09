package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeHerdCoopTest{
 @Test fun healthAndCoopInvariants(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="Ferme",structure="individual"))
  add(FarmCommand("h","sector.herd.create","f","h",name="H",crop="Bovin",date="2026-12-01",studioValue=5))
  add(FarmCommand("hold","health.hold","f","hold",plotId="h",date="2026-12-02",crop="2026-12-05",type="withdrawal",name="Attente",reference="V1"))
  val exit=FarmCommand("out","sector.herd.event","f","h",date="2026-12-06",type="departure",reference="Sortie",studioValue=1,expectedVersion=1)
  assertNull(Agriculture.apply(s,exit).state)
  add(FarmCommand("milk","health.product","f","milk",plotId="h",date="2026-12-03",type="milk",studioValue=100,reference="P"))
  assertTrue(s.animalProducts.first().heldAtRecord)
  val release=FarmCommand("release","health.release","f","hold",date="2026-12-05",type="confirmed",reference="V2")
  assertNull(Agriculture.apply(s,release.copy(date="2026-12-04")).state);add(release);add(exit)
  add(FarmCommand("g","org.group.create","f","g",name="G",studioValue=3))
  add(FarmCommand("m","org.member.add","f","m",plotId="g",name="M",reference="M1"))
  add(FarmCommand("v","coopvote.create","f","v",plotId="g",name="Budget",date="2026-12-01",reference="V",studioValue=1))
  val close=FarmCommand("close","coopvote.close","f","v",date="2026-12-03",reference="PV",expectedVersion=1)
  assertNull(Agriculture.apply(s,close).state)
  val ballot=FarmCommand("b","coopvote.cast","f","v",plotId="m",date="2026-12-02",type="yes",reference="B",expectedVersion=1)
  add(ballot);assertNull(Agriculture.apply(s,ballot.copy(id="b2",expectedVersion=2)).state)
  add(close.copy(expectedVersion=2));assertNull(Agriculture.apply(s,ballot.copy(id="b3",expectedVersion=3)).state)
  assertTrue(NativeLocalRecovery.verify(s))
 }
}
