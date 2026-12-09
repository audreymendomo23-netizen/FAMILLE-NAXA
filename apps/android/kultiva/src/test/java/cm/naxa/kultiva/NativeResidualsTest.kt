package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeResidualsTest{
 @Test fun trackedLotsAndEmployment(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10))
  add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("i","stock.create","f","i",name="S",unit="g",date="2026-12-01",reference="SKU"))
  val a=FarmCommand("a","inputlot.receive","f","a",plotId="i",name="A",crop="2026-12-05",buyerAlias="S",date="2026-12-02",reference="A",studioValue=10,expectedVersion=1)
  add(a);add(a.copy(id="b",entityId="b",name="B",crop="2026-12-10",reference="B",expectedVersion=2))
  val issue=FarmCommand("issue","inputlot.issue","f","b",plotId="i",cycleId="c",date="2026-12-02",reference="I",studioValue=10,expectedVersion=3)
  assertNull(Agriculture.apply(s,issue).state)
  assertNull(Agriculture.apply(s,issue.copy(entityId="a",date="2026-12-06")).state)
  assertNull(Agriculture.apply(s,FarmCommand("bypass","stock.move","f","i",type="loss",date="2026-12-02",reference="X",studioValue=1,expectedVersion=3)).state)
  add(issue.copy(entityId="a"));assertEquals(10L,s.nativeInputs.first().quantity)
  add(FarmCommand("j","employment.job","f","j",name="Récolte",buyerAlias="F",date="2026-12-01",crop="2026-12-10",reference="J",studioValue=1))
  val app=FarmCommand("ap","employment.apply","f","ap",plotId="j",name="A",date="2026-12-02",reference="A",structure="consented")
  assertNull(Agriculture.apply(s,app.copy(structure="")).state);add(app);add(app.copy(id="ap2",entityId="ap2",name="B"))
  val review=FarmCommand("rev","employment.review","f","ap",type="shortlisted",date="2026-12-03",reference="R",expectedVersion=1)
  add(review);assertNull(Agriculture.apply(s,review.copy(id="rev2",entityId="ap2")).state)
  add(review.copy(id="rev2",entityId="ap2",type="declined"))
  add(FarmCommand("close","employment.close","f","j",date="2026-12-04",reference="C",expectedVersion=1))
  assertTrue(s.nativeJobs.first().closed);assertTrue(NativeLocalRecovery.verify(s))
 }
}
