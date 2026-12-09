package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.*
class NativeCanonicalSectorTest {
 private fun id(n:Int)="81000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 @Test fun sectorMappings(){
 val c=FarmCommand(id(2),"sector.herd.create",id(1),id(3),name="H",crop="Bovin",date="2026-12-01",studioValue=10)
 val r=NativeCanonical.convert(c)!!;assertEquals("herd.create",r.kind);assertEquals("10",r.payload["count"]!!.jsonPrimitive.content)
 val fish=c.copy(id=id(4),entityId=id(5),kind="sector.fish.create",plotId=id(6),crop="Tilapia")
 assertEquals(id(6),NativeCanonical.convert(fish)!!.payload["pondId"]!!.jsonPrimitive.content)
 assertTrue(NativeCanonical.preflight(FarmState(outbox=listOf(c,fish)),id(1))!!.ready)
 }
}
