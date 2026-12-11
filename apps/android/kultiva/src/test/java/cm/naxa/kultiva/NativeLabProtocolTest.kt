package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeLabProtocolTest{
 @Test fun protocolTransitionAndReplicates(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"))
  add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10))
  add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("lab","labprotocol.create","f","lab",cycleId="c",name="Essai",crop="Masse",unit="g",date="2026-12-01",reference="P"))
  fun cmd(id:String,kind:String,version:Int,arm:String="",sample:String="")=FarmCommand(id,"labprotocol."+kind,"f","lab",date="2026-12-02",reference="R",expectedVersion=version,type=arm,name=sample,studioValue=10)
  assertNull(Agriculture.apply(s,cmd("m0","measure",1,"control","A")).state)
  add(cmd("start","start",1));add(cmd("pause","pause",2))
  assertNull(Agriculture.apply(s,cmd("m0","measure",3,"control","A")).state)
  add(cmd("resume","resume",3));add(cmd("m1","measure",4,"control","A"))
  assertNull(Agriculture.apply(s,cmd("dup","measure",5,"control","a")).state)
  assertNull(Agriculture.apply(s,cmd("early","close",5)).state)
  add(cmd("m2","measure",5,"control","B"));add(cmd("m3","measure",6,"variant","A"));add(cmd("m4","measure",7,"variant","B"))
  add(cmd("close","close",8));assertEquals("closed",s.nativeProtocols.first().status);assertTrue(NativeLocalRecovery.verify(s));val report=checkNotNull(NativeLabProtocolFlow.report(s,"f","lab"));assertEquals(2,report.arms.first().count);assertEquals("10000",report.arms.first().meanMilli);assertEquals("10",report.arms.first().min);assertEquals(false,report.scientificValidation);assertNull(NativeLabProtocolFlow.report(s,"other","lab"))
 }
}
