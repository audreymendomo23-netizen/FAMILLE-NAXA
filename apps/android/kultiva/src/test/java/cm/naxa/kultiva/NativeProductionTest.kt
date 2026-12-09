package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeProductionTest{
 @Test fun landSeedRotationAndColdScopeReplay(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"))
  add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  val land=FarmCommand("l","production.land","f","l",plotId="p",type="rent",structure="confirmed",date="2026-12-01",reference="L")
  assertNull(Agriculture.apply(s,land.copy(farmId="g")).state);add(land)
  val v=FarmCommand("v","production.variety","f","v",cycleId="c",name="V",buyerAlias="S",lotId="001",crop="2026-12-10",date="2026-12-02",reference="V")
  assertNull(Agriculture.apply(s,v.copy(crop="2026-12-01")).state);add(v)
  val r=FarmCommand("r","production.rotation","f","r",plotId="p",cycleId="c",crop="Haricot",type="rotation",date="2026-12-04",reference="R")
  assertNull(Agriculture.apply(s,r).state);add(FarmCommand("cl","cycle.close","f","c",date="2026-12-03",expectedVersion=1));add(r)
  add(FarmCommand("cap","production.capture","f","cap",name="Z",crop="S",studioValue=1000,studioSecond=200,structure="confirmed",date="2026-12-02",reference="C"))
  val cold=FarmCommand("cold","production.captureCold","f","cold",lotId="cap",studioValue=20,date="2026-12-03",reference="T")
  assertNull(Agriculture.apply(s,cold.copy(farmId="g")).state);assertNull(Agriculture.apply(s,cold.copy(date="2026-12-01")).state);add(cold)
  assertFalse(s.nativeCaptures.first().authorizationVerified);assertTrue(NativeLocalRecovery.verify(s))
 }
}
