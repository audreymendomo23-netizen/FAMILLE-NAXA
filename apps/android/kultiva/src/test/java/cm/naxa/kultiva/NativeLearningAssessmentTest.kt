package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeLearningAssessmentTest{
 @Test fun latestCorrectAttemptAndReplay(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("p","learningflow.plan","f","p",name="A",type="production",date="2026-12-02",reference="R"))
  val close=FarmCommand("cl","learningflow.assessedComplete","f","p",date="2026-12-02",reference="R",expectedVersion=1)
  assertNull(Agriculture.apply(s,close).state)
  val wrong=FarmCommand("a","learningflow.assess","f","a",plotId="p",date="2026-12-02",reference="R",studioValue=1,expectedVersion=1)
  add(wrong);assertNull(Agriculture.apply(s,close.copy(expectedVersion=2)).state)
  assertNull(Agriculture.apply(s,close.copy(kind="learningflow.complete",expectedVersion=2)).state)
  add(wrong.copy(id="b",entityId="b",studioValue=0,expectedVersion=2))
  add(close.copy(expectedVersion=3));assertTrue(NativeLocalRecovery.verify(s))
 }
}
