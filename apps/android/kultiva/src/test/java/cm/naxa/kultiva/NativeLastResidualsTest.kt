package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeLastResidualsTest{
 @Test fun priceAndDraftLab(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  val p=FarmCommand("p","exchange.price","f","p",name="Maïs",crop="M",date="2026-12-01",reference="S1",priceXafPerKg=500,structure="confirmed")
  assertNull(Agriculture.apply(s,p.copy(structure="")).state);add(p);add(p.copy(id="p2",entityId="p2",priceXafPerKg=701,reference="S2",date="2026-12-02"))
  assertEquals(600L,NativeExchange.priceSummary(s,"f","2026-12-09").first().median);assertEquals(1,NativeExchange.priceSummary(s,"f","2026-12-01").first().count)
  add(FarmCommand("plot","plot.create","f","plot",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="plot",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("lab","labprotocol.create","f","lab",cycleId="c",name="Essai",crop="Masse",unit="g",date="2026-12-01",reference="P"))
  fun lab(id:String,kind:String,v:Int,arm:String="",sample:String="")=FarmCommand(id,"labprotocol."+kind,"f","lab",date="2026-12-02",reference="R",expectedVersion=v,type=arm,name=sample,studioValue=10)
  val draft=FarmCommand("d","exchange.labProposal","f","d",plotId="lab",cycleId="c",name="Examiner",date="2026-12-03",reference="R",structure="confirmed")
  assertNull(Agriculture.apply(s,draft).state)
  add(lab("start","start",1));add(lab("m1","measure",2,"control","A"));add(lab("m2","measure",3,"control","B"));add(lab("m3","measure",4,"variant","A"));add(lab("m4","measure",5,"variant","B"));add(lab("close","close",6))
  val prior=s.cycles;add(draft);assertFalse(s.nativeLabProposals.first().productionEffect);assertEquals(prior,s.cycles);assertTrue(NativeLocalRecovery.verify(s))
 }
}
