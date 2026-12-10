package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP02Test {
 @Test fun groupedQuoteAndTariffSnapshot(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"))
  for(e in listOf("e","e2")){add(FarmCommand(e,"org.equipment.create","f",e,name=e,reference=e));add(FarmCommand("rate"+e,"org.equipment.rate","f",e,reference="R",studioValue=500,expectedVersion=1))}
  val q=FarmCommand("q","org.equipment.groupQuote","f","q",lotId="e,e2",name="A",date="2026-12-03",crop="2026-12-04",reference="Q",structure="confirmed")
  assertNull(Agriculture.apply(s,q.copy(lotId="e,e")).state);assertNull(Agriculture.apply(s,q.copy(farmId="g")).state);add(q);assertEquals(1000L,s.nativeRentalQuotes.first().totalXaf);assertTrue(s.nativeBookings.isEmpty())
  add(FarmCommand("b","org.equipment.reserve","f","b",plotId="e",name="A",date="2026-12-03",crop="2026-12-04"));assertNull(Agriculture.apply(s,q.copy(id="q2",entityId="q2")).state)
  add(FarmCommand("re","org.equipment.rate","f","e",reference="N",studioValue=700,expectedVersion=2));assertEquals(500L,s.nativeBookings.first().quotedXaf);assertEquals(1000L,s.nativeRentalQuotes.first().totalXaf);assertTrue(Agriculture.apply(s,q).duplicate);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun interventionDisputeVersionAndConsent(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("e","org.equipment.create","f","e",name="E",reference="E"));add(FarmCommand("b","org.equipment.reserve","f","b",plotId="e",name="A",date="2026-12-03",crop="2026-12-04"))
  val i=FarmCommand("i","exchange.intervention","f","i",plotId="b",name="Retour",buyerAlias="O",type="damaged",date="2026-12-03",reference="I");assertNull(Agriculture.apply(s,i.copy(buyerAlias="")).state);add(i)
  val d=FarmCommand("d","exchange.interventionDispute","f","i",name="État",date="2026-12-04",reference="D",structure="confirmed",expectedVersion=1);assertNull(Agriculture.apply(s,d.copy(structure="")).state);add(d)
  val r=FarmCommand("r","exchange.interventionResolve","f","i",type="agreement_declared",date="2026-12-04",reference="R",structure="confirmed",expectedVersion=2);assertNull(Agriculture.apply(s,r.copy(expectedVersion=1)).state);add(r);assertEquals("agreement_declared",s.nativeInterventions.first().disputeStatus);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun moderationAppealPreservesOtherHides(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  fun ex(kind:String,id:String,entity:String,plot:String="",type:String="",version:Int=0)=FarmCommand(id,"exchange."+kind,"f",entity,plotId=plot,type=type,name="R",date="2026-12-03",reference=id,structure="confirmed",expectedVersion=version)
  add(ex("post","p","p"));for(id in listOf("r1","r2"))add(ex("report",id,id,plot="p"));for(id in listOf("r1","r2"))add(ex("moderate","m"+id,id,type="hide",version=1))
  val a=ex("appeal","a","r1",version=2);assertNull(Agriculture.apply(s,a.copy(structure="")).state);add(a);add(ex("appealReview","v","r1",type="restore",version=3));assertTrue(s.nativePosts.first().hidden)
  add(ex("appeal","a2","r2",version=2));add(ex("appealReview","v2","r2",type="restore",version=3));assertFalse(s.nativePosts.first().hidden);assertNull(Agriculture.apply(s,a.copy(id="repeat",expectedVersion=4)).state);assertTrue(NativeLocalRecovery.verify(s))
 }
}
