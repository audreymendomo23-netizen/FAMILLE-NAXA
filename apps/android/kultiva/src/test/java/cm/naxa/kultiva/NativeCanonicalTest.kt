package cm.naxa.kultiva
import org.junit.Assert.*
import org.junit.Test
import kotlinx.serialization.json.*
class NativeCanonicalTest{
 private fun id(n:Int)="81000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 @Test fun mapsNativeAndBlocksPartialHistory(){
  val site=id(1);val c=FarmCommand(id(2),"event.record",site,id(3),cycleId=id(4),name="Récolte",date="2026-12-01",type="harvest",quantity=10000,unit="g")
  val r=NativeCanonical.convert(c)!!;assertEquals("10000",r.payload["quantity"]!!.jsonPrimitive.content);assertEquals("Récolte",r.payload["note"]!!.jsonPrimitive.content)
  val g=FarmCommand(id(5),"org.group.create",site,id(6),name="Coop",studioValue=10)
  val a=NativeCanonical.preflight(FarmState(outbox=listOf(c,g)),site)!!;assertTrue(a.ready);assertEquals("group.create",a.commands[1].kind)
  val unsupported=g.copy(id=id(7),kind="native.nursery");val b=NativeCanonical.preflight(FarmState(outbox=listOf(c,g,unsupported)),site)!!;assertFalse(b.ready);assertEquals(listOf(id(7)),b.unsupported)
  assertTrue(runCatching{NativeCanonical.read("https://example.com","fixture",FinanceScope(site,id(9)))}.isFailure)
 }
}
