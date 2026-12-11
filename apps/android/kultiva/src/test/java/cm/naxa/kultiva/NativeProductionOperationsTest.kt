package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeProductionOperationsTest{
 @Test fun eightTracksAndLoyableReferenceReplay(){
  var s=FarmState();fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"));add(FarmCommand("h","event.record","f","h",cycleId="c",date="2026-12-02",name="H",type="harvest",quantity=1000,unit="g"))
  add(FarmCommand("a","sector.herd.create","f","a",name="A",crop="volaille",studioValue=10,date="2026-12-01"));add(FarmCommand("feed","sector.herd.event","f","a",type="feed",date="2026-12-02",reference="F",studioValue=100,expectedVersion=1))
  for((id,type) in listOf("eg" to "eggs","mi" to "milk"))add(FarmCommand(id,"health.product","f",id,plotId="a",date="2026-12-03",reference=id,type=type,studioValue=5))
  add(FarmCommand("pond","sector.pond.create","f","pond",name="B",areaM2=10));add(FarmCommand("fish","sector.fish.create","f","fish",plotId="pond",crop="Tilapia",studioValue=10,date="2026-12-01"));add(FarmCommand("cap","production.capture","f","cap",name="Z",crop="Poisson",studioValue=100,studioSecond=20,date="2026-12-03",reference="C",structure="confirmed"))
  val rows=NativeProductionOperations.dossiers(s,"f");assertEquals(NativeProductionOperations.tracks.keys,rows.map{it.track}.toSet());assertTrue(NativeProductionOperations.dossiers(s,"g").isEmpty())
  for(x in rows){val c=FarmCommand("r"+x.track,"production.trackReview","f","r"+x.track,type=x.track,lotId=x.targetId,date="2026-12-04",reference=x.track,buyerAlias="action_required",name="Revue",structure="confirmed");assertNull(Agriculture.apply(s,c.copy(farmId="g")).state);add(c)}
  assertEquals(8,s.nativeProductionReviews.size);assertTrue(s.nativeProductionReviews.none{it.qualified});assertEquals(1,s.events.size)
  val lead=FarmCommand("l","production.landLead","f","l",lotId="abc-123",name="Douala",type="rent",date="2026-12-04",reference="L",structure="confirmed");assertNull(Agriculture.apply(s,lead.copy(lotId="https://evil.invalid")).state);add(lead);assertNull(Agriculture.apply(s,lead.copy(id="l2",entityId="l2",reference="L2")).state);assertEquals(NativeProductionOperations.LOYABLE_TERRAIN+"?annonce=abc-123",s.nativeLandLeads.first().url);assertTrue(NativeLocalRecovery.verify(s))
 }
}
