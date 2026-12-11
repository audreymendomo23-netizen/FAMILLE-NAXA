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
  val pts=listOf(NativeCollectionStop("first","f","hf",1,0,0,"manual","C"),NativeCollectionStop("far","f","hf",1,0,100,"manual","C"),NativeCollectionStop("near","f","hf",1,0,1,"manual","C"));assertEquals(listOf("first","near","far"),NativeLogistics.suggestedOrder(pts).map{it.id})
 }
}
