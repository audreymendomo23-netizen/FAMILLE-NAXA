package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeLedgerTest{
 @Test fun scopeBalanceAndClose(){
  var s=FarmState()
  fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="Ferme",structure="individual"))
  add(FarmCommand("g","farm.create","g","g",name="Autre",structure="individual"))
  val post=FarmCommand("e","ledger.post","f","e",name="CASH",type="SALES",date="2026-12-01",reference="R1",studioValue=100)
  add(post);assertTrue(Agriculture.apply(s,post).duplicate);assertTrue(NativeLedger.balances(s,"g").isEmpty())
  assertNull(Agriculture.apply(s,post.copy(id="bad",entityId="bad",reference="r1")).state)
  assertNull(Agriculture.apply(s,post.copy(id="bad",entityId="bad",reference="bad",studioValue=0)).state)
  assertNull(Agriculture.apply(s,FarmCommand("cross","ledger.reverse","g","cross",plotId="e",date="2026-12-02",reference="X")).state)
  add(FarmCommand("close","ledger.close","f","close",date="2026-12-01",reference="C1"))
  assertNull(Agriculture.apply(s,post.copy(id="late",entityId="late",reference="late")).state)
  val reverse=FarmCommand("rev","ledger.reverse","f","rev",plotId="e",date="2026-12-02",reference="R2")
  add(reverse);assertNull(Agriculture.apply(s,reverse.copy(id="dup",entityId="dup",reference="R3")).state)
  assertEquals(mapOf("CASH" to "0","SALES" to "0"),NativeLedger.balances(s,"f"));assertTrue(NativeLocalRecovery.verify(s))
 }
}
