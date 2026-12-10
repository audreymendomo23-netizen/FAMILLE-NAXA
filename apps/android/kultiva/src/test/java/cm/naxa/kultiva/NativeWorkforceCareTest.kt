package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeWorkforceCareTest{
 @Test fun attendanceAndCareFlowReplay(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10))
  add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  val staff=FarmCommand("staff","workforce.staff","f","staff",name="A",type="field_worker",structure="consented",date="2026-12-01",reference="R")
  assertNull(Agriculture.apply(s,staff.copy(structure="")).state);add(staff)
  val clock=FarmCommand("a","workforce.attendance","f","a",plotId="staff",date="2026-12-02",reference="R",structure="consented",studioValue=480,studioSecond=600)
  add(clock);assertNull(Agriculture.apply(s,clock.copy(id="b",entityId="b",studioValue=599,studioSecond=620)).state)
  assertEquals("120",NativeWorkforce.minutes(s,"f"))
  add(FarmCommand("care","native.care","f","care",cycleId="c",date="2026-12-02",name="Maïs",reference="Observation",studioValue=2))
  val close=FarmCommand("cl","careflow.close","f","cl",plotId="care",date="2026-12-03",reference="R",type="referred")
  assertNull(Agriculture.apply(s,close).state)
  add(FarmCommand("follow","careflow.followup","f","follow",plotId="care",date="2026-12-03",reference="Suivi",studioValue=3))
  add(close);assertFalse(s.nativeCareClosures.first().verifiedCure)
  assertNull(Agriculture.apply(s,close.copy(id="other",entityId="other")).state)
  assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun statusCannotPredateAttendanceAndSuspendedStaffCannotClock(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("staff","workforce.staff","f","staff",name="A",type="field_worker",structure="consented",date="2026-12-01",reference="R"))
  val clock=FarmCommand("a","workforce.attendance","f","a",plotId="staff",date="2026-12-03",reference="R",structure="consented",studioValue=0,studioSecond=1440)
  add(clock)
  val suspend=FarmCommand("suspend","workforce.suspend","f","staff",date="2026-12-02",reference="R",expectedVersion=1)
  assertNull(Agriculture.apply(s,suspend).state);add(suspend.copy(date="2026-12-03"))
  assertNull(Agriculture.apply(s,clock.copy(id="b",entityId="b",date="2026-12-04")).state)
  assertEquals(s,Agriculture.apply(s,clock).state);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun scheduledWorkRequiresSafetyAndBlocksOverlapAndSuspension(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("staff","workforce.staff","f","staff",name="A",type="field_worker",structure="consented",date="2026-12-01",reference="R"))
  val a=FarmCommand("a","workforce.assign","f","a",plotId="staff",date="2026-12-03",reference="R",structure="consented",type="safety_declared",name="Récolte",crop="Chaleur",buyerAlias="Pause prévue",studioValue=480,studioSecond=600)
  assertNull(Agriculture.apply(s,a.copy(type="")).state);add(a)
  assertNull(Agriculture.apply(s,a.copy(id="b",entityId="b",studioValue=599,studioSecond=620)).state)
  val suspend=FarmCommand("suspend","workforce.suspend","f","staff",date="2026-12-03",reference="R",expectedVersion=1)
  assertNull(Agriculture.apply(s,suspend).state)
  val finish=FarmCommand("finish","workforce.assignmentFinish","f","a",date="2026-12-03",reference="R",structure="confirmed",type="completed",expectedVersion=1)
  assertNull(Agriculture.apply(s,finish.copy(expectedVersion=0)).state);add(finish);add(suspend)
  assertFalse(s.nativeWorkAssignments.first().verified);assertEquals(s,Agriculture.apply(s,finish).state);assertTrue(NativeLocalRecovery.verify(s))
 }
}
