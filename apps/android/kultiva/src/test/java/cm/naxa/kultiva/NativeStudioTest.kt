package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeStudioTest{
 @Test fun germinationAndIsolation(){
   val initial=Agriculture.apply(FarmState(),FarmCommand("f0","farm.create","f","f",name="F",structure="individual")).state!!
   val c=FarmCommand("g0","native.germination","f","g",name="Test",studioValue=20,studioSecond=15)
   val s=Agriculture.apply(initial,c).state!!
   assertEquals(7500,s.nativeTrials.first().rateBp);assertEquals(initial.events,s.events)
   assertTrue(Agriculture.apply(s,c).duplicate);assertNull(Agriculture.apply(s,c.copy(id="g1",entityId="g2",studioSecond=21)).state)
 }
 @Test fun coachNoFarmAndLandGuard(){
   var s=Agriculture.apply(FarmState(),FarmCommand("c0","native.coach.create","personal","c",name="Projet",studioValue=0)).state!!
   for(i in 1..2)s=Agriculture.apply(s,FarmCommand("c"+i,"native.coach.advance","personal","c",expectedVersion=i,reference="R")).state!!
   assertNull(Agriculture.apply(s,FarmCommand("c3","native.coach.advance","personal","c",expectedVersion=3,reference="R")).state)
   assertEquals(3,Agriculture.apply(s,FarmCommand("c3","native.coach.advance","personal","c",expectedVersion=3,reference="R",type="land_checked")).state!!.nativeCoaches.first().stage)
 }
}
