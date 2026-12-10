package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP07P09Test{
 @Test fun traceWaterAndRotationWithoutDuplicateEffects(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=100));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("v","production.variety","f","v",cycleId="c",name="V",buyerAlias="S",lotId="001",crop="2026-12-20",date="2026-12-01",reference="V"))
  add(FarmCommand("n","native.nursery","f","n",crop="Maïs",reference="001",date="2026-12-01",studioValue=20));add(FarmCommand("m","native.nursery.move","f","n",cycleId="c",date="2026-12-02",reference="M",studioValue=10,expectedVersion=1))
  val t=FarmCommand("t","production.nurseryTrace","f","t",cycleId="c",plotId="n",lotId="v",date="2026-12-04",reference="T",structure="confirmed");add(t);assertNull(Agriculture.apply(s,t.copy(id="dup",entityId="dup",reference="DUP")).state);assertEquals(10L,s.nativeNurseries.single().remaining)
  val w=FarmCommand("w","production.waterBudget","f","w",cycleId="c",crop="2026-12-10",date="2026-12-04",reference="W",studioValue=1000,structure="confirmed");add(w);assertNull(Agriculture.apply(s,w.copy(id="w2",entityId="w2",reference="W2")).state);add(FarmCommand("i","native.irrigation","f","i",cycleId="c",date="2026-12-05",reference="I",studioValue=1200));assertEquals("1200" to "-200",NativeProduction.waterBudget(s,s.nativeProductionLinks.last()))
  add(FarmCommand("close","cycle.close","f","c",date="2026-12-06",expectedVersion=1));add(FarmCommand("rot","production.rotation","f","rot",plotId="p",cycleId="c",crop="Haricot",type="rotation",date="2026-12-06",reference="ROT"));add(FarmCommand("next","cycle.create","f","next",plotId="p",crop="Haricot",date="2026-12-07"));add(FarmCommand("link","production.rotationLink","f","link",cycleId="next",lotId="rot",date="2026-12-07",reference="LINK",structure="confirmed"))
  val before=s.cycles;add(FarmCommand("sim","production.scenario","f","sim",plotId="p",name="Haricot",areaM2=50,studioValue=5000,studioSecond=3000,date="2026-12-07",reference="SIM",structure="confirmed"));assertEquals(before,s.cycles);assertTrue(NativeLocalRecovery.verify(s))
 }
}
