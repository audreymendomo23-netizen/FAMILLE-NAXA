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
 @Test fun positiveCrossWaveCanonicalLinksAndTwin(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  fun review(kind:String,id:String,target:String="",n:Long=0,cycle:String="c")=FarmCommand(id,"production."+kind,"f",id,cycleId=cycle,lotId=target,name="Revue",date="2026-12-04",reference=id,studioValue=n,structure="confirmed")
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=100));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("h","event.record","f","h",cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=10000,unit="g"))
  add(FarmCommand("o","offer.create","f","o",lotId="h",name="Maïs",quantity=2000,priceXafPerKg=500));add(FarmCommand("r","order.reserve","f","r",offerId="o",buyerAlias="B",quantity=1000,expectedVersion=1))
  add(FarmCommand("tr","logistics.create","f","tr",plotId="r",name="T",date="2026-12-03",studioValue=1000,reference="TR"));add(FarmCommand("depart","logistics.step","f","tr",type="dispatched",date="2026-12-03",reference="DEP",expectedVersion=1));assertNull(Agriculture.apply(s,review("transportProof","early","tr",2)).state)
  add(FarmCommand("liv","order.deliver","f","r",reference="LIV",expectedVersion=1));add(FarmCommand("received","logistics.step","f","tr",type="received",date="2026-12-04",reference="REC",expectedVersion=2));add(review("transportProof","tp","tr",3));assertEquals(1000L,s.nativeCrossWaveLinks.last().quantity)
  add(FarmCommand("b","factory.batch.create","f","b",lotId="h",name="Farine",date="2026-12-03",studioValue=2000,studioSecond=1500,reference="B"));add(FarmCommand("cold","factory.cold.record","f","cold",plotId="b",date="2026-12-03",studioValue=40,reference="COLD"));add(review("batchEvidence","be","b",1));assertEquals(500L,s.nativeCrossWaveLinks.last().lossG);assertEquals("cold",s.nativeCrossWaveLinks.last().coldId)
  add(FarmCommand("plan","learningflow.plan","f","plan",name="A",type="production",date="2026-12-02",reference="PLAN"));assertNull(Agriculture.apply(s,review("studyEvidence","early2","plan")).state)
  add(FarmCommand("a","learningflow.assess","f","a",plotId="plan",studioValue=0,date="2026-12-03",reference="A",expectedVersion=1));add(FarmCommand("done","learningflow.assessedComplete","f","plan",date="2026-12-03",reference="DONE",expectedVersion=2));add(review("studyEvidence","study","plan"))
  add(FarmCommand("project","native.coach.create","personal","project",name="Projet",studioValue=1000));for(i in 1..7)add(FarmCommand("adv"+i,"native.coach.advance","personal","project",expectedVersion=i,reference="R",type="land_checked"));add(FarmCommand("link","learningflow.coachLink","f","link",plotId="project",cycleId="c",date="2026-12-02",reference="LINK"));add(review("coachReview","coachreview","link"));assertEquals(7,s.nativeCoaches.single().stage)
  add(FarmCommand("exp","labprotocol.create","f","exp",cycleId="c",name="Essai",crop="Poids",unit="g",date="2026-12-02",reference="EXP"));add(FarmCommand("start","labprotocol.start","f","exp",date="2026-12-02",reference="START",expectedVersion=1));var version=2;for(arm in listOf("control","variant"))for(i in 1..2)add(FarmCommand(arm+i,"labprotocol.measure","f","exp",type=arm,name=arm+i,date="2026-12-03",studioValue=100L*i,reference=arm+i,expectedVersion=version++));add(FarmCommand("close","labprotocol.close","f","exp",date="2026-12-03",reference="CLOSE",expectedVersion=version));add(review("labReview","lab","exp"));assertEquals(2,s.nativeCrossWaveLinks.last().controlCount)
  add(review("environmentMeasure","m1",n=100).copy(type="water",crop="measured_declared"));add(review("environmentMeasure","m2",n=50).copy(type="water",crop="estimated"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"));val before=s;val t=checkNotNull(Commerce.twin(s,"f"));assertEquals(1,t.crossWave.counts["labReview"]);assertEquals(listOf("100","50"),t.crossWave.environment.map{it.declaredTotal});assertEquals(0,Commerce.twin(s,"g")!!.crossWave.counts["labReview"]);assertEquals(before,s);assertTrue(NativeLocalRecovery.verify(s))
 }
}
