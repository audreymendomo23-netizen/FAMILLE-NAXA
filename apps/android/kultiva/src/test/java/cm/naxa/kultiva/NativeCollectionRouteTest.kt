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
 }
}
