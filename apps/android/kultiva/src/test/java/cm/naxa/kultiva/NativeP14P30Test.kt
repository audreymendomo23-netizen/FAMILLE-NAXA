package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP14P30Test{
 @Test fun environmentAndFinanceEvidenceWithNoOperationalMutation(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=100));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  val before=s.cycles;val m=FarmCommand("m","production.environmentMeasure","f","m",cycleId="c",type="energy",crop="estimated",studioValue=1000,name="Revue",date="2026-12-04",reference="M",structure="confirmed")
  assertNull(Agriculture.apply(s,m.copy(studioValue=-1)).state);assertNull(Agriculture.apply(s,m.copy(crop="certified")).state);assertNull(Agriculture.apply(s,m.copy(structure="")).state);add(m)
  add(FarmCommand("fin","production.financeReview","f","fin",cycleId="c",name="Revue",date="2026-12-04",reference="FIN",structure="confirmed"));assertEquals("Wh",s.nativeCrossWaveLinks.first().unit);assertEquals("0",s.nativeCrossWaveLinks.last().indicativeDifferenceXaf);assertEquals(before,s.cycles)
  for(kind in listOf("transportProof","batchEvidence","studyEvidence","coachReview","labReview"))assertNull(Agriculture.apply(s,FarmCommand(kind,"production."+kind,"f",kind,cycleId="c",lotId="unknown",name="Revue",date="2026-12-04",reference=kind,studioValue=1,structure="confirmed")).state)
  assertTrue(NativeLocalRecovery.verify(s))
 }
}
