package cm.naxa.kultiva
import org.junit.Assert.*
import org.junit.Test
class AgricultureTest {
    private val f=FarmCommand("e1","farm.create","f","f",name="Ferme",structure="individual")
    private val p=FarmCommand("e2","plot.create","f","p",name="Parcelle",areaM2=1000)
    private val c=FarmCommand("e3","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01")
    private val h=FarmCommand("e4","event.record","f","h",name="Récolte",cycleId="c",date="2026-12-09",type="harvest",quantity=25000,unit="g")
    private fun seed()=listOf(f,p,c,h).fold(FarmState()){s,x->Agriculture.apply(s,x).state!!}
    @Test fun lifecycle(){val s=seed();assertEquals(1,s.farms.size);assertEquals(25000L,s.events.single().quantity ?: -1L);val close=FarmCommand("e5","cycle.close","f","c",date="2026-12-09",expectedVersion=1);val next=Agriculture.apply(s,close).state!!;assertEquals("2026-12-09",next.cycles.single().end);assertNull(Agriculture.apply(next,h.copy(id="e6",entityId="h2")).state)}
    @Test fun duplicate(){val s=seed();assertTrue(Agriculture.apply(s,h).duplicate);assertEquals("EVENT_ID_COLLISION",Agriculture.apply(s,h.copy(quantity=10)).reason)}
    @Test fun scopeAndValidation(){val s=seed();assertNull(Agriculture.apply(s,c.copy(id="e7",entityId="c2",farmId="other")).state);assertNull(Agriculture.apply(s,h.copy(id="e8",entityId="h2",date="2026-02-30")).state);assertNull(Agriculture.apply(s,h.copy(id="e9",entityId="h2",quantity=-1)).state)}
    @Test fun replay100(){var s=seed();repeat(100){i->s=Agriculture.apply(s,h.copy(id="op"+i,entityId="event"+i)).state!!};assertEquals(104,s.outbox.size);assertEquals(101,s.events.size)}
}
