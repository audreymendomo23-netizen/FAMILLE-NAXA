package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeCollectionRouteTest{
 @Test fun orderedMultiFarmPlan(){
  var s=FarmState();val d="2026-12-01";fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}}
  for(f in listOf("f","g")){add(FarmCommand(f,"farm.create",f,f,name=f,structure="individual"));add(FarmCommand("p"+f,"plot.create",f,"p"+f,name="P",areaM2=10));add(FarmCommand("c"+f,"cycle.create",f,"c"+f,plotId="p"+f,crop="Maïs",date=d));add(FarmCommand("h"+f,"event.record",f,"h"+f,cycleId="c"+f,type="harvest",date=d,name="H",quantity=1000,unit="g"))}
  add(FarmCommand("r","logistics.route.create","f","r",name="T",studioValue=1500,crop=d,date=d,reference="r",structure="confirmed"))
  val a=FarmCommand("a","logistics.route.add","f","r",plotId="f",lotId="hf",quantity=800,studioValue=4000000,studioSecond=9000000,type="manual",buyerAlias="C",careSpread="consented",date=d,reference="a",structure="confirmed",expectedVersion=1)
  assertNull(Agriculture.apply(s,a.copy(careSpread="unknown")).state);assertNull(Agriculture.apply(s,a.copy(studioValue=91000000)).state);add(a);assertNull(Agriculture.apply(s,a.copy(id="over",reference="over",plotId="g",lotId="hg",expectedVersion=2)).state);add(a.copy(id="b",reference="b",plotId="g",lotId="hg",quantity=700,expectedVersion=2));assertEquals("1500",NativeLogistics.plannedG(s.nativeCollectionRoutes.first()).toString())
  fun step(id:String,to:String,v:Int)=FarmCommand(id,"logistics.route.step","f","r",type=to,date=d,reference=id,structure="confirmed",expectedVersion=v)
  fun visit(id:String,stop:String,to:String,v:Int)=FarmCommand(id,"logistics.route.visit","f","r",offerId=stop,type=to,date=d,reference=id,structure="confirmed",expectedVersion=v,name="Absent")
  add(step("go","started",3));assertNull(Agriculture.apply(s,visit("late","b","visited",4)).state);assertNull(Agriculture.apply(s,step("early","closed",4)).state);add(visit("v1","a","visited",4));add(visit("v2","b","skipped",5));add(step("close","closed",6));assertEquals("closed",s.nativeCollectionRoutes.first().status);assertEquals(1000L,Commerce.availableLot(s,"f","hf"));assertTrue(NativeLocalRecovery.verify(s))
  add(FarmCommand("r2","logistics.route.create","f","r2",name="T",studioValue=1000,crop=d,date=d,reference="r2",structure="confirmed"))
  val gps=a.copy(id="gps",entityId="r2",reference="gps",type="device_position");assertNull(Agriculture.apply(s,gps).state);add(gps.copy(locationAccuracyM=12));add(step("start2","started",2).copy(entityId="r2"));add(visit("visit2","gps","visited",3).copy(entityId="r2"))
  val pickup=FarmCommand("pickup","logistics.route.pickup","f","r2",offerId="gps",quantity=500,name="A",buyerAlias="T",date=d,reference="pickup",structure="confirmed",expectedVersion=4);assertNull(Agriculture.apply(s,pickup.copy(quantity=801)).state);add(pickup);assertEquals(500L,Commerce.availableLot(s,"f","hf"));assertNull(Agriculture.apply(s,step("close2","closed",5).copy(entityId="r2")).state)
  val hand=FarmCommand("hand","logistics.route.handover","f","r2",offerId="gps",quantity=500,name="D",date=d,reference="hand",structure="confirmed",expectedVersion=5);assertNull(Agriculture.apply(s,hand.copy(quantity=499)).state);add(hand);add(step("done","closed",6).copy(entityId="r2"));assertEquals(500L,Commerce.availableLot(s,"f","hf"));assertTrue(NativeLocalRecovery.verify(s))
  fun wh(id:String,farm:String)=FarmCommand(id,"factory.warehouse.create",farm,id,name=id,studioValue=500,date=d,reference=id,structure="confirmed")
  add(wh("W","g"));add(wh("R","f"))
  val receipt=FarmCommand("receipt","logistics.route.receive","f","r2",offerId="gps",plotId="g",lotId="W",quantity=500,name="D",buyerAlias="Reception",date=d,reference="receipt",structure="confirmed",expectedVersion=7)
  assertNull(Agriculture.apply(s,receipt.copy(name="X")).state);assertNull(Agriculture.apply(s,receipt.copy(plotId="f")).state);add(receipt.copy(quantity=200));assertNull(Agriculture.apply(s,receipt.copy(id="overreceipt",reference="overreceipt",quantity=301,expectedVersion=8)).state);add(receipt.copy(id="receipt2",reference="receipt2",quantity=300,expectedVersion=8));assertEquals(200L,s.nativeFoodStorage[0].remainingG);assertEquals("g",s.nativeFoodStorage[0].farmId);assertTrue(NativeFactory.storageBlocked(s,s.nativeFoodStorage[0]));assertNull(Agriculture.apply(s,receipt.copy(id="repeat",reference="repeat",expectedVersion=9)).state);assertEquals(500L,Commerce.availableLot(s,"f","hf"))
  add(FarmCommand("r3","logistics.route.create","f","r3",name="T",studioValue=500,crop=d,date=d,reference="r3",structure="confirmed"));add(a.copy(id="stop3",entityId="r3",reference="stop3",quantity=500));add(step("start3","started",2).copy(entityId="r3"));add(visit("visit3","stop3","visited",3).copy(entityId="r3"));add(pickup.copy(id="pick3",entityId="r3",offerId="stop3",reference="pick3"))
  add(FarmCommand("hold3","logistics.route.quarantine","f","r3",offerId="stop3",name="Isolation",date=d,reference="hold3",structure="confirmed",expectedVersion=5));assertNull(Agriculture.apply(s,hand.copy(id="blocked",entityId="r3",offerId="stop3",reference="blocked",expectedVersion=6)).state);assertNull(Agriculture.apply(s,step("early3","closed",6).copy(entityId="r3")).state)
  val ret=receipt.copy(id="return3",kind="logistics.route.return",entityId="r3",offerId="stop3",plotId="f",lotId="R",name="A",buyerAlias="Retour",reference="return3",expectedVersion=6,quantity=200);add(ret);assertNull(Agriculture.apply(s,step("earlyreturn","closed",7).copy(entityId="r3")).state);add(ret.copy(id="return4",reference="return4",expectedVersion=7,quantity=300));assertEquals(0L,Commerce.availableLot(s,"f","hf"));assertEquals(200L,s.nativeFoodStorage[2].remainingG);assertTrue(NativeFactory.storageBlocked(s,s.nativeFoodStorage[2]));add(step("close3","closed",8).copy(entityId="r3"))
  add(FarmCommand("inspect","factory.storage.inspect","f","return3",type="acceptable_declared",name="I",offerId="DOC",buyerAlias="Controle",studioValue=200,date=d,reference="QI",structure="confirmed",expectedVersion=1));val release=FarmCommand("release","factory.storage.releaseReturn","f","return3",name="I",offerId="QI",buyerAlias="Revue",date=d,reference="QR",structure="confirmed",expectedVersion=2);assertNull(Agriculture.apply(s,release).state);add(release.copy(name="A"));assertFalse(NativeFactory.storageBlocked(s,s.nativeFoodStorage[2]));assertTrue(NativeFactory.storageBlocked(s,s.nativeFoodStorage[0]));assertTrue(NativeLocalRecovery.verify(s))
  val pts=listOf(NativeCollectionStop("first","f","hf",1,0,0,"manual","C"),NativeCollectionStop("far","f","hf",1,0,100,"manual","C"),NativeCollectionStop("near","f","hf",1,0,1,"manual","C"));assertEquals(listOf("first","near","far"),NativeLogistics.suggestedOrder(pts).map{it.id})
 }

 private fun qualificationFixture():Pair<FarmState,FarmCommand>{
  var s=FarmState();val d="2026-12-01";fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}}
  for(f in listOf("f","g")){add(FarmCommand(f,"farm.create",f,f,name=f,structure="individual"));add(FarmCommand("p"+f,"plot.create",f,"p"+f,name="P",areaM2=10));add(FarmCommand("c"+f,"cycle.create",f,"c"+f,plotId="p"+f,crop="Maïs",date=d));add(FarmCommand("h"+f,"event.record",f,"h"+f,cycleId="c"+f,type="harvest",date=d,name="H",quantity=1000,unit="g"))}
  add(FarmCommand("r","logistics.route.create","f","r",name="T",studioValue=1000,crop=d,date=d,reference="R",structure="confirmed"))
  return s to FarmCommand("a","logistics.route.add","f","r",plotId="f",lotId="hf",quantity=1000,studioValue=90000000,studioSecond=-180000000,type="manual",buyerAlias="C",careSpread="consented",date=d,reference="A",structure="confirmed",expectedVersion=1)
 }
 @Test fun LOG01G1CoordinateConsentBoundary(){
  val (s,a)=qualificationFixture()
  for(c in listOf(a.copy(careSpread="unknown"),a.copy(studioValue=90000001),a.copy(studioSecond=-180000001),a.copy(type="device_position",locationAccuracyM=0)))assertNull(Agriculture.apply(s,c).state)
  val next=checkNotNull(Agriculture.apply(s,a).state);assertEquals(90000000L,next.nativeCollectionRoutes.first().stops.first().latitudeE6);assertTrue(NativeLocalRecovery.verify(next))
 }
 @Test fun LOG02G1LocalScopeCapacityAndVersion(){
  val (s,a)=qualificationFixture();for(c in listOf(a.copy(farmId="g"),a.copy(expectedVersion=0),a.copy(quantity=1001)))assertNull(Agriculture.apply(s,c).state)
  val next=checkNotNull(Agriculture.apply(s,a).state);assertEquals("1000",NativeLogistics.plannedG(next.nativeCollectionRoutes.first()).toString());assertNull(Agriculture.apply(next,a.copy(id="other",reference="B",expectedVersion=2,plotId="g",lotId="hg",quantity=1)).state);assertTrue(NativeLocalRecovery.verify(next))
 }
 @Test fun LOG02G1OrderedLifecycleAndPrematureClosure(){
  var (s,a)=qualificationFixture();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(a);val d="2026-12-01"
  fun step(id:String,to:String,v:Int)=FarmCommand(id,"logistics.route.step","f","r",type=to,date=d,reference=id,structure="confirmed",expectedVersion=v)
  add(step("start","started",2));assertNull(Agriculture.apply(s,step("early","closed",3)).state)
  add(FarmCommand("visit","logistics.route.visit","f","r",offerId="a",type="skipped",date=d,reference="visit",structure="confirmed",expectedVersion=3,name="Absent"))
  add(step("close","closed",4));assertEquals("closed",s.nativeCollectionRoutes.first().status);assertTrue(NativeLocalRecovery.verify(s))
 }
}
