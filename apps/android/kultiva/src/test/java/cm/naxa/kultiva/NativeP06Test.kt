package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP06Test{
 @Test fun geometryLandDocumentAndSeedRevisionReplay(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  val b=FarmCommand("b","boundary.set","f","p",name="[[10,4],[10.001,4],[10.001,4.001],[10,4.001]]",type="gps_declared",structure="confirmed")
  assertNull(Agriculture.apply(s,b.copy(farmId="g")).state);assertNull(Agriculture.apply(s,b.copy(structure="")).state);assertNull(NativeProduction.boundary("[[0,0],[0.01,0.01],[0,0.01],[0.01,0]]"));add(b);assertEquals(10L,s.plots.single().areaM2);assertTrue(s.nativeBoundaries.single().areaM2>10000)
  add(FarmCommand("l","production.land","f","l",plotId="p",type="rent",date="2026-12-01",reference="L",structure="confirmed"))
  val d=FarmCommand("d","production.landDocument","f","d",plotId="p",lotId="l",name="Bail A",type="lease",crop="2027-12-01",date="2026-12-02",reference="D",studioValue=1,structure="confirmed");assertNull(Agriculture.apply(s,d.copy(studioValue=0)).state);add(d);assertFalse(s.nativeLandDocuments.single().verified)
  val v=FarmCommand("v","production.variety","f","v",cycleId="c",name="V",buyerAlias="S",lotId="001",crop="2026-12-10",date="2026-12-02",reference="V");add(v)
  val rev=v.copy(id="v2",entityId="v2",kind="production.varietyRevise",lotId="v",name="V corrigée",crop="2026-12-11",date="2026-12-03",reference="V2",expectedVersion=1,structure="confirmed");assertNull(Agriculture.apply(s,rev.copy(expectedVersion=0)).state);add(rev);assertNull(Agriculture.apply(s,rev.copy(id="fork",entityId="fork")).state);assertEquals(2,s.nativeVarieties.size);assertEquals("001",NativeProduction.currentVarieties(s,"f","c").single().seedLot);assertEquals(2,NativeProduction.currentVarieties(s,"f","c").single().version);assertTrue(NativeLocalRecovery.verify(s))
 }
}
