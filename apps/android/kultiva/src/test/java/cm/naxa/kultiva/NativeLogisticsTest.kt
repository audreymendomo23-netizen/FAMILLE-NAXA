package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeLogisticsTest {
 @Test fun transportLifecycle(){
 var s=FarmState(farms=listOf(FarmRecord("f","F","individual"),FarmRecord("g","G","individual")),orders=listOf(OrderRecord("o","f","offer","h","A",1000,500)))
 val c=FarmCommand("c","logistics.create","f","t",plotId="o",name="T",date="2026-12-01",studioValue=1000,reference="R")
 assertNull(Agriculture.apply(s,c.copy(farmId="g")).state)
 s=Agriculture.apply(s,c).state!!
 s=Agriculture.apply(s,c.copy(id="c2",entityId="t2")).state!!
 val go=FarmCommand("go","logistics.step","f","t",date="2026-12-02",type="dispatched",reference="R",expectedVersion=1)
 s=Agriculture.apply(s,go).state!!;assertTrue(Agriculture.apply(s,go).duplicate)
 assertNull(Agriculture.apply(s,go.copy(id="go2",entityId="t2")).state)
 val receive=go.copy(id="receive",type="received",expectedVersion=2,date="2026-12-03")
 assertNull(Agriculture.apply(s,receive).state)
 s=s.copy(orders=s.orders.map{it.copy(state="delivered")})
 val held=s.copy(nativeRecalls=listOf(NativeRecallRecord("hold","f","h","2026-12-03","H","Contrôle")));assertNull(Agriculture.apply(held,receive).state);assertEquals("dispatched",held.nativeTransports.first().status)
 s=Agriculture.apply(s,receive).state!!;assertEquals("received",s.nativeTransports.first().status)
 assertEquals(s,Json.decodeFromString<FarmState>(Json.encodeToString(s)))
 }
}
