package cm.naxa.zipple
import org.junit.Assert.*
import org.junit.Test
class ZippleOfflinePolicyTest {
 @Test fun onlyExistingFiveIntentsAreEligible() {
  assertEquals(setOf("produce","lot_receive","count_lot","expense_record","expense_submit"),ZippleOfflinePolicy.actions)
  assertFalse("guest_order_create" in ZippleOfflinePolicy.actions)
  assertFalse("payment_confirm" in ZippleOfflinePolicy.actions)
 }
 @Test fun roleScopeAndReviewGateAreMandatory() {
  for(role in listOf("promoteur","manager","staff","unknown"))for(permitted in listOf(true,false))for(current in listOf(true,false))for(blocked in listOf(true,false)){
   assertEquals(role in setOf("promoteur","manager")&&permitted&&current&&!blocked,ZippleOfflinePolicy.mayQueue(role,permitted,current,blocked))
  }
 }
}
