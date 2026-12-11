package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeFoodStorageTest{
 @Test fun sharedStockAndQuarantine(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"));add(FarmCommand("h","event.record","f","h",cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=1000,unit="g"))
  fun store(id:String,kind:String,source:String,q:Long)=FarmCommand(id,"factory.storage.in","f",id,type=kind,lotId=source,name="A",date="2026-12-03",reference=id,studioValue=q,structure="confirmed")
  add(store("s","harvest","h",600));assertEquals(400L,Commerce.availableLot(s,"f","h"));assertNull(Agriculture.apply(s,store("over","harvest","h",401)).state)
  val batch=FarmCommand("b","factory.batch.create","f","b",lotId="h",name="Farine",date="2026-12-03",reference="B",studioValue=500,studioSecond=300);assertNull(Agriculture.apply(s,batch).state);add(batch.copy(studioValue=400))
  add(store("t","batch","b",300));assertNull(Agriculture.apply(s,store("dup","batch","b",1)).state)
  fun event(kind:String,id:String,target:String,q:Long,v:Int)=FarmCommand(id,"factory.storage."+kind,"f",target,date="2026-12-04",reference=id,studioValue=q,structure="confirmed",expectedVersion=v)
  assertNull(Agriculture.apply(s,event("out","out","t",1,1)).state);add(event("count","count","t",280,1));assertEquals(300L,s.nativeFoodStorage[1].remainingG);assertEquals(-20L,s.nativeFoodStorage[1].history.first().differenceG)
  add(FarmCommand("release","factory.batch.review","f","b",date="2026-12-04",reference="R",type="released_declared",expectedVersion=1));add(event("out","out","t",100,2));assertEquals(200L,s.nativeFoodStorage[1].remainingG);add(event("out","free","s",100,1));assertEquals(100L,Commerce.availableLot(s,"f","h"));assertTrue(NativeLocalRecovery.verify(s))
  val wh=FarmCommand("w","factory.warehouse.create","f","w",name="A",studioValue=700,date="2026-12-04",reference="W",structure="confirmed");add(wh);assertEquals("700",NativeFactory.warehouseUsed(s,"f","A").toString());assertNull(Agriculture.apply(s,wh.copy(id="small",kind="factory.warehouse.resize",studioValue=699,reference="SMALL",expectedVersion=1)).state)
  assertNull(Agriculture.apply(s,store("full","harvest","h",1).copy(date="2026-12-04")).state)
  add(event("count","count2","s",480,2));val loss=FarmCommand("loss","factory.storage.approveLoss","f","s",name="Écart déclaré",offerId="count2",date="2026-12-04",reference="LOSS",structure="confirmed",expectedVersion=3);add(loss);assertEquals(480L,s.nativeFoodStorage[0].remainingG);assertEquals(20L,s.nativeFoodStorage[0].lossG);assertEquals(100L,Commerce.availableLot(s,"f","h"));assertNull(Agriculture.apply(s,loss.copy(id="again",expectedVersion=4)).state)
  add(FarmCommand("entry","ledger.post","f","entry",date="2026-12-04",reference="ENTRY",name="LOSS",type="STOCK",studioValue=50));val link=FarmCommand("link","factory.storage.linkLoss","f","s",offerId="LOSS",plotId="entry",date="2026-12-04",reference="LINK",structure="confirmed",expectedVersion=4);add(link);assertEquals(1,s.ledgerEntries.size);assertEquals("linked_declared",NativeFactory.lossLedgerStatus(s,s.nativeFoodStorage[0],s.nativeFoodStorage[0].history.first{it.type=="loss"}));assertNull(Agriculture.apply(s,link.copy(id="twice",reference="TWICE",expectedVersion=5)).state)
  add(FarmCommand("rev","ledger.reverse","f","rev",plotId="entry",date="2026-12-05",reference="REV"));assertEquals("reversed_or_missing",NativeFactory.lossLedgerStatus(s,s.nativeFoodStorage[0],s.nativeFoodStorage[0].history.first{it.type=="loss"}));assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun LOG03G1StorageTemperatureScopeBoundsAndNoRelease(){
  var s=FarmState();fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"));add(FarmCommand("h","event.record","f","h",cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=1000,unit="g"))
  add(FarmCommand("b","factory.batch.create","f","b",lotId="h",name="Farine",date="2026-12-03",reference="B",studioValue=400,studioSecond=300))
  add(FarmCommand("s","factory.storage.in","f","s",type="batch",lotId="b",name="A",date="2026-12-03",reference="S",studioValue=300,structure="confirmed"))
  val temp=FarmCommand("temp","factory.storage.temperature","f","s",date="2026-12-04",reference="T",name="O",offerId="R",studioSecond=-1000,structure="confirmed",expectedVersion=1)
  for(c in listOf(temp.copy(studioSecond=-1001),temp.copy(studioSecond=1001),temp.copy(name=""),temp.copy(offerId=""),temp.copy(structure=""),temp.copy(date="2026-12-02"),temp.copy(farmId="g"),temp.copy(expectedVersion=0)))assertNull(Agriculture.apply(s,c).state)
  add(temp);val x=s.nativeFoodStorage.first();assertEquals(-1000L,x.history.first().temperatureDeciC);assertEquals("not_assessed",x.history.first().compliance);assertEquals(300L,x.remainingG);assertTrue(NativeFactory.storageBlocked(s,x))
  assertNull(Agriculture.apply(s,temp.copy(id="new",expectedVersion=2)).state);add(temp.copy(id="next",reference="T2",studioSecond=1000,expectedVersion=2));assertEquals(2,s.nativeFoodStorage.first().history.size);assertTrue(NativeLocalRecovery.verify(s))
 }
 @Test fun LOG03FACT02TRACE03ConservationIncidentPropagatesAndRequiresReview(){
  var s=FarmState();fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"));add(FarmCommand("h","event.record","f","h",cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=1000,unit="g"))
  add(FarmCommand("b","factory.batch.create","f","b",lotId="h",name="Farine",date="2026-12-03",reference="B",studioValue=400,studioSecond=300));add(FarmCommand("r","factory.batch.review","f","b",date="2026-12-03",reference="R",type="released_declared",expectedVersion=1))
  fun store(id:String,kind:String,src:String,q:Long)=FarmCommand(id,"factory.storage.in","f",id,type=kind,lotId=src,name="A",date="2026-12-03",reference=id,studioValue=q,structure="confirmed")
  add(store("s","batch","b",300));add(store("hstore","harvest","h",200))
  fun event(kind:String,id:String,v:Int)=FarmCommand(id,"factory.storage."+kind,"f","s",date="2026-12-04",reference=id,structure="confirmed",expectedVersion=v)
  fun temperature(id:String,v:Int)=event("temperature",id,v).copy(studioSecond=80,name="A",offerId="probe")
  add(temperature("t1",1));val incident=event("incident","inc",2).copy(offerId="t1",name="A",buyerAlias="écart",plotId="e1")
  assertNull(Agriculture.apply(s,incident.copy(farmId="g")).state);assertNull(Agriculture.apply(s,incident.copy(offerId="missing")).state);add(incident)
  assertEquals(0L,Commerce.availableLot(s,"f","h"));assertTrue(s.nativeFoodStorage.all{NativeFactory.storageBlocked(s,it)});assertNull(Agriculture.apply(s,event("out","out",3).copy(studioValue=1)).state)
  val review=event("incidentReview","review",3).copy(lotId="inc",offerId="t1",name="B",type="reviewed_declared",buyerAlias="contrôle",plotId="e2")
  assertNull(Agriculture.apply(s,review).state);add(temperature("t2",3));val r2=review.copy(expectedVersion=4,offerId="t2");assertNull(Agriculture.apply(s,r2.copy(name="a")).state);add(r2)
  val close=event("incidentClose","close",5).copy(lotId="inc",offerId="review",name="C",buyerAlias="revue",plotId="e3");assertNull(Agriculture.apply(s,close.copy(name="b")).state);add(close)
  assertEquals(400L,Commerce.availableLot(s,"f","h"));assertTrue(s.nativeFoodStorage.none{NativeFactory.storageBlocked(s,it)});assertEquals(listOf(300L,200L),s.nativeFoodStorage.map{it.remainingG});assertTrue(NativeLocalRecovery.verify(s))
 }
}
