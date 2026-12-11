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
 }
}
