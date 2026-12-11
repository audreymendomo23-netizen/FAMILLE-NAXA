package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeLogisticsTest {
 @Test fun versionedReassignment(){
 var s=FarmState(farms=listOf(FarmRecord("f","F","individual")),orders=listOf(OrderRecord("o","f","offer","h","A",1000,500)))
 fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
 add(FarmCommand("new","logistics.create","f","t",plotId="o",name="T",date="2026-12-01",studioValue=1000,reference="R"))
 val change=FarmCommand("change","logistics.reassign","f","t",name="T2",studioValue=1200,date="2026-12-02",crop="2026-12-03",reference="R2",structure="confirmed",expectedVersion=1)
 assertNull(Agriculture.apply(s,change.copy(studioValue=999)).state);assertNull(Agriculture.apply(s,change.copy(structure="")).state)
 val orders=s.orders;add(change);assertEquals(orders,s.orders);assertEquals("T",s.nativeTransports.single().reassignments.single().previousCarrier);assertEquals("T2",s.nativeTransports.single().carrierAlias);assertTrue(Agriculture.apply(s,change).duplicate);assertNull(Agriculture.apply(s,change.copy(id="stale")).state)
 add(FarmCommand("go","logistics.step","f","t",date="2026-12-03",type="dispatched",reference="GO",expectedVersion=2));assertNull(Agriculture.apply(s,change.copy(id="late",expectedVersion=3)).state)
 assertEquals(s,Json.decodeFromString<FarmState>(Json.encodeToString(s)))
 }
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
