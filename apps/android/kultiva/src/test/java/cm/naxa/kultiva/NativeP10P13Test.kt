package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP10P13Test{
 @Test fun preventionVaccineAndFishTraceReplay(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=100));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("case","native.care","f","case",cycleId="c",name="Maïs",reference="Taches",date="2026-12-01",studioValue=2))
  add(FarmCommand("obs","careflow.followup","f","obs",plotId="case",reference="Observation",date="2026-12-02",studioValue=3))
  val proof=FarmCommand("proof","production.careEvidence","f","proof",plotId="case",lotId="obs",name="Alias local",date="2026-12-03",reference="PROOF",structure="confirmed");assertNull(Agriculture.apply(s,proof.copy(structure="")).state);add(proof)
  add(FarmCommand("prev","production.prevention","f","prev",plotId="case",name="Suivre",date="2026-12-03",crop="2026-12-06",type="observe",reference="PREV",structure="confirmed"));assertEquals("overdue_local",NativeProduction.preventionStatus(s,s.nativeHealthLinks.last(),"2026-12-07"));add(FarmCommand("done","production.preventionDone","f","done",lotId="prev",name="Observé",date="2026-12-08",reference="DONE",structure="confirmed"))
  val plan=s.nativeHealthLinks.first{it.id=="prev"};assertEquals("planned_local",NativeProduction.preventionStatus(s,plan,"2026-12-05"));assertEquals("overdue_local",NativeProduction.preventionStatus(s,plan,"2026-12-07"));assertEquals("completed_declared",NativeProduction.preventionStatus(s,plan,"2026-12-08"))
  add(FarmCommand("herd","sector.herd.create","f","herd",name="H",crop="bovin",date="2026-12-01",studioValue=5));add(FarmCommand("vacc","sector.herd.event","f","herd",type="vaccination",date="2026-12-02",studioValue=3,reference="V",expectedVersion=1));add(FarmCommand("vt","production.vaccinationTrace","f","vt",lotId="vacc",name="Lot déclaré",buyerAlias="Vet",date="2026-12-03",reference="VT",structure="confirmed"))
  add(FarmCommand("hold","health.hold","f","hold",plotId="herd",type="quarantine",date="2026-12-02",crop="2026-12-06",name="Contrôle",reference="HOLD"));add(FarmCommand("milk","health.product","f","milk",plotId="herd",type="milk",date="2026-12-03",studioValue=500,reference="MILK"));add(FarmCommand("q","production.animalProductQuality","f","q",lotId="milk",name="Mesure",date="2026-12-04",reference="Q",studioValue=40,structure="confirmed"));assertEquals(true,s.nativeHealthLinks.last().held)
  add(FarmCommand("pond","sector.pond.create","f","pond",name="Bassin",areaM2=50));add(FarmCommand("fish","sector.fish.create","f","fish",plotId="pond",crop="Tilapia",studioValue=20,date="2026-12-01"));add(FarmCommand("h","sector.fish.event","f","fish",type="harvest",studioValue=8,date="2026-12-03",reference="H",expectedVersion=1));val lot=FarmCommand("lot","production.fishLot","f","lot",lotId="h",name="Pesée",date="2026-12-04",reference="LOT",studioValue=2000,structure="confirmed");add(lot);assertNull(Agriculture.apply(s,lot.copy(id="dup",entityId="dup",reference="DUP")).state);assertEquals(12L,s.nativeFish.single().count);assertTrue(NativeLocalRecovery.verify(s))
 }
}
