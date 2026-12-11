package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeSurveillanceTest{
 private class Fixture{
  var s=FarmState()
  fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}}
  fun deny(c:FarmCommand){assertNull(Agriculture.apply(s,c).state)}
  init{for(f in listOf("f","g","h")){add(FarmCommand(f,"farm.create",f,f,name=f,structure="individual"));add(FarmCommand("p"+f,"plot.create",f,"p"+f,name="P",areaM2=10));add(FarmCommand("c"+f,"cycle.create",f,"c"+f,plotId="p"+f,crop="Maïs",date="2026-12-01"));add(FarmCommand("x"+f,"native.care",f,"x"+f,cycleId="c"+f,name="Maïs",reference="Observation",date="2026-12-02",studioValue=2))}}
  fun event(action:String,id:String,v:Int=0,f:String="f")=FarmCommand(id,"careflow.surveillance",f,id,plotId="x"+f,type=action,date="2026-12-05",reference=id,structure="confirmed",expectedVersion=v)
 }
 @Test fun BIO03BIO09ConsentThresholdExpiryRevocation(){
  val f=Fixture();val focus=f.event("focus","f1").copy(name="Centre",careSpread="consented")
  f.deny(focus.copy(name="4.01,9.71"));f.deny(focus.copy(careSpread="unknown"));f.add(focus);f.deny(focus.copy(id="dup",entityId="dup",reference="dup",expectedVersion=1))
  f.add(f.event("focus","g1",f="g").copy(name="Centre",careSpread="consented"));assertTrue(NativeSurveillance.regional(f.s,"2026-12-05").isEmpty())
  f.add(f.event("focus","h1",f="h").copy(name="Centre",careSpread="consented"));assertEquals(listOf("Centre"),NativeSurveillance.regional(f.s,"2026-12-05"));assertTrue(NativeSurveillance.regional(f.s,"2027-02-01").isEmpty())
  f.deny(f.event("revoke","bad",1).copy(plotId="xg"));f.add(f.event("revoke","rev",1));assertTrue(NativeSurveillance.regional(f.s,"2026-12-05").isEmpty());assertTrue(NativeLocalRecovery.verify(f.s))
 }
 @Test fun BIO08BIO14BIO15ComparisonEscalationActionRecurrence(){
  val f=Fixture()
  fun obs(id:String,date:String,q:Long)=FarmCommand(id,"careflow.followup","f",id,plotId="xf",date=date,reference="Observation",studioValue=q)
  f.add(obs("before","2026-12-03",2));f.add(FarmCommand("plan","production.prevention","f","plan",plotId="xf",name="Observer",date="2026-12-03",crop="2026-12-04",reference="P",type="observe",structure="confirmed"))
  f.add(FarmCommand("done","production.preventionDone","f","done",lotId="plan",name="Observation",date="2026-12-04",reference="D",structure="confirmed"));f.add(obs("after","2026-12-05",4))
  val compare=f.event("comparison","compare").copy(lotId="before",offerId="after",name="A",buyerAlias="B");f.deny(compare.copy(buyerAlias="a"));f.deny(compare.copy(offerId="before"));f.add(compare);assertEquals(4,f.s.nativeSurveillance.first().afterSeverity)
  val escalation=f.event("escalation","escalate",1).copy(lotId="after",name="Aggravation",careSpread="consented");f.deny(escalation.copy(careSpread="unknown"));f.add(escalation)
  f.add(f.event("intervention","link",2).copy(lotId="plan",offerId="after",name="R"))
  f.add(FarmCommand("close","careflow.close","f","close",plotId="xf",date="2026-12-05",reference="R",type="referred"))
  f.add(FarmCommand("new","native.care","f","new",cycleId="cf",name="Maïs",reference="Observation",date="2026-12-06",studioValue=2))
  val rec=f.event("recurrence","rec").copy(plotId="new",date="2026-12-06",lotId="xf",name="R");f.deny(rec.copy(lotId="xg"));f.add(rec);assertTrue(NativeLocalRecovery.verify(f.s))
 }
}
