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
}
