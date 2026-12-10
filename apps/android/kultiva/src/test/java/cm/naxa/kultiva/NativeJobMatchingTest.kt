package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeJobMatchingTest{
 @Test fun voluntaryScopeCapacityAndExplanation(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"))
  val j=FarmCommand("j","employment.job","f","j",name="Récolte maïs",buyerAlias="Centre",studioValue=1,date="2026-12-10",crop="2026-12-11",reference="J")
  add(j);add(j.copy(id="other",entityId="other",farmId="g"));add(j.copy(id="different",entityId="different",buyerAlias="Littoral"))
  fun search(consent:Boolean=true,date:String="2026-12-09",skill:String="récolte")=NativeJobMatching.search(s,"f",skill,"centre",date,consent)
  val before=s;assertEquals("consent_required",search(false).status);val r=search();assertEquals(listOf("j"),r.rows.map{it.id});assertEquals(4,r.rows.first().reasons.size);assertFalse(r.externalAction);assertEquals(0,search(date="2026-12-11").rows.size);assertEquals("invalid",search(skill="").status);assertEquals(before,s)
  add(FarmCommand("a","employment.apply","f","a",plotId="j",name="A",date="2026-12-09",reference="A",structure="consented"))
  add(FarmCommand("r","employment.review","f","a",type="shortlisted",date="2026-12-10",reference="R",expectedVersion=1))
  assertEquals(0,search().rows.size);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun closedOfferRequiresHumanReviewAndDisappearsFromSearch(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("j","employment.job","f","j",name="Récolte",buyerAlias="Centre",studioValue=2,date="2026-12-10",crop="2026-12-11",reference="J"))
  val application=FarmCommand("a","employment.apply","f","a",plotId="j",name="A",date="2026-12-09",reference="A",structure="consented")
  add(application)
  val close=FarmCommand("close","employment.close","f","j",date="2026-12-10",reference="R",expectedVersion=1)
  assertNull(Agriculture.apply(s,close).state)
  add(FarmCommand("r","employment.review","f","a",type="declined",date="2026-12-10",reference="R",expectedVersion=1))
  assertNull(Agriculture.apply(s,close.copy(expectedVersion=0)).state)
  assertNull(Agriculture.apply(s,close.copy(date="2026-12-09")).state)
  add(close)
  assertTrue(NativeJobMatching.search(s,"f","récolte","centre","2026-12-09",true).rows.isEmpty())
  assertNull(Agriculture.apply(s,application.copy(id="b",entityId="b",name="B")).state)
  assertEquals(s,Agriculture.apply(s,close).state);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun consentedAppealReopensRefusalOnceWithoutAutomaticShortlist(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("j","employment.job","f","j",name="Récolte",buyerAlias="Centre",studioValue=1,date="2026-12-10",crop="2026-12-12",reference="J"))
  add(FarmCommand("a","employment.apply","f","a",plotId="j",name="A",date="2026-12-09",reference="A",structure="consented"))
  add(FarmCommand("r","employment.review","f","a",type="declined",date="2026-12-10",reference="R",expectedVersion=1))
  val appeal=FarmCommand("appeal","employment.appeal","f","a",date="2026-12-11",reference="Réexamen",structure="consented",expectedVersion=2)
  assertNull(Agriculture.apply(s,appeal.copy(structure="")).state);assertNull(Agriculture.apply(s,appeal.copy(date="2026-12-09")).state)
  add(appeal);assertEquals("draft_local",s.nativeApplications.first().status);assertEquals("R",s.nativeApplications.first().priorDecisionReference)
  val review=FarmCommand("r2","employment.review","f","a",type="declined",date="2026-12-11",reference="R2",expectedVersion=3)
  assertNull(Agriculture.apply(s,review.copy(date="2026-12-10")).state);add(review)
  assertNull(Agriculture.apply(s,appeal.copy(id="repeat",expectedVersion=4)).state);assertEquals(s,Agriculture.apply(s,appeal).state);assertTrue(NativeLocalRecovery.verify(s))
 }
}
