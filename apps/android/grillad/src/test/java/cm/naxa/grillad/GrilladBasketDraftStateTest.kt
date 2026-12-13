package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test
class GrilladBasketDraftStateTest{
 private fun draft()=GrilladBasketDraftState().apply{qty["item"]="2";received="2000";query="Poulet";family="Poulet";method="mtn_momo";open=true}
 @Test fun reserveDoesNotEraseAndOnlyExactConfirmationClears(){
  val d=draft()
  d.reserved("event-a")
  assertEquals("2",d.qty["item"]);assertEquals("2000",d.received);assertFalse(d.open)
  assertFalse(d.confirmed("other"));assertEquals("event-a",d.event)
  assertTrue(runCatching{d.reserved("other")}.isFailure)
  d.reserved("event-a")
  assertTrue(d.confirmed("event-a"))
  assertTrue(d.qty.isEmpty());assertEquals("",d.received);assertNull(d.event);assertEquals("cash",d.method)
 }
 @Test fun definitiveRejectionPreservesAllInputsAndReopens(){
  val d=draft();d.reserved("event-a")
  assertFalse(d.rejected("other"))
  assertTrue(d.rejected("event-a"))
  assertNull(d.event);assertTrue(d.open);assertEquals("2",d.qty["item"]);assertEquals("2000",d.received);assertEquals("Poulet",d.query);assertEquals("Poulet",d.family);assertEquals("mtn_momo",d.method)
  d.reserved("event-b");assertFalse(d.confirmed("event-a"));assertEquals("event-b",d.event)
 }
 @Test fun noUnrelatedConfirmationOrRejectionClearsUnsubmittedDraft(){
  val d=draft();assertFalse(d.confirmed("event-a"));assertFalse(d.rejected("event-a"));assertEquals("2",d.qty["item"]);assertTrue(d.open)
 }
}
