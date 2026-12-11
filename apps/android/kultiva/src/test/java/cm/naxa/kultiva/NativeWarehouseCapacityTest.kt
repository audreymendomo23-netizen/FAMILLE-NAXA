package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeWarehouseCapacityTest{
 @Test fun scopedCapacityAndReplay(){
  var s=FarmState();fun add(c:FarmCommand){val result=Agriculture.apply(s,c);s=checkNotNull(result.state){"${c.kind} / ${c.id}: ${result.reason}"}}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"))
  add(FarmCommand("i","stock.create","f","i",name="Semences",unit="g",reference="S",date="2026-12-01"))
  add(FarmCommand("r","inputlot.receive","f","l",plotId="i",name="L",buyerAlias="S",crop="2026-12-31",studioValue=200,date="2026-12-01",reference="R",expectedVersion=1))
  fun w(id:String,name:String,unit:String,cap:Long,farm:String="f")=FarmCommand(id,"inputlot.warehouseCreate",farm,id,name=name,unit=unit,studioValue=cap,date="2026-12-02",reference=id,structure="confirmed")
  add(w("w","A","g",100));add(w("v","B","g",200));add(w("ml","A","ml",1));add(w("other","A","g",1,"g"));assertNull(Agriculture.apply(s,w("dup","a","g",200)).state)
  fun move(id:String,dest:String,q:Long,version:Int,origin:String="")=FarmCommand(id,"inputlot.transfer","f","l",plotId="i",name=dest,buyerAlias=origin,studioValue=q,date="2026-12-03",reference=id,structure="confirmed",expectedVersion=version)
  assertNull(Agriculture.apply(s,move("too","A",101,2)).state);assertNull(Agriculture.apply(s,move("unknown","C",1,2)).state);add(move("a","a",100,2));add(move("b","B",100,3));assertNull(Agriculture.apply(s,move("full","A",1,4,"B")).state)
  val shrink=FarmCommand("shrink","inputlot.warehouseResize","f","w",studioValue=99,date="2026-12-04",reference="shrink",structure="confirmed",expectedVersion=1);assertNull(Agriculture.apply(s,shrink).state);add(shrink.copy(id="grow",reference="grow",studioValue=150))
  assertEquals("100",NativeInputLots.occupancy(s,"f","g","A").toString());assertEquals("0",NativeInputLots.occupancy(s,"f","ml","A").toString());assertEquals("0",NativeInputLots.occupancy(s,"g","g","A").toString());assertEquals(150L,s.nativeInputWarehouses.first().capacity);assertTrue(NativeLocalRecovery.verify(s))
 }
}
