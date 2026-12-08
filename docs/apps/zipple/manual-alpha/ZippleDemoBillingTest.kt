package cm.naxa.zipple
import org.junit.Test
import org.junit.Assert.*
internal class ZippleDemoBillingTest {
 @Test fun pricingMatchesFrozenPolicy(){
  val b=ZippleDemoBilling()
  assertEquals(5000L,b.amount("ACCESS","monthly"));assertEquals(50000L,b.amount("ACCESS","annual"))
  assertEquals(18000L,b.amount("PREMIUM","monthly"));assertEquals(180000L,b.amount("PREMIUM","annual"))
  assertTrue(runCatching{b.amount("PREMIUM","quarterly")}.isFailure)
 }
 @Test fun onlyMatchedIntentActivatesAndCannotRepeat(){
  val b=ZippleDemoBilling();b.quote("ACCESS","monthly","orange_money")
  assertTrue(runCatching{b.confirm()}.isFailure);b.launch();b.reconcile("pending")
  assertEquals(ZippleDemoBilling.Access.NONE,b.access())
  b.reconcile("success");assertEquals(ZippleDemoBilling.Access.NONE,b.access())
  b.confirm();assertEquals(ZippleDemoBilling.Access.ACTIVE,b.access())
  assertTrue(runCatching{b.confirm()}.isFailure);assertEquals(1,b.history.size)
 }
 @Test fun failureAndCancellationPreserveSubscription(){
  val b=ZippleDemoBilling();b.quote("PREMIUM","annual","mtn_momo");b.launch();b.reconcile("failed")
  assertNull(b.subscription);b.quote("ACCESS","monthly","orange_money");b.cancel();assertNull(b.subscription)
  b.quote("PREMIUM","monthly","mtn_momo");b.launch();b.reconcile("success");b.confirm()
  val s=b.subscription;b.quote("ACCESS","annual","orange_money");b.launch();b.reconcile("cancelled");assertEquals(s,b.subscription)
 }
 @Test fun graceAndRenewal(){
  val b=ZippleDemoBilling();b.quote("ACCESS","annual","orange_money");b.launch();b.reconcile("success");b.confirm()
  val end=b.subscription!!.ends;b.advanceToGrace();assertEquals(ZippleDemoBilling.Access.GRACE,b.access())
  b.advanceToExpired();assertEquals(ZippleDemoBilling.Access.EXPIRED,b.access())
  assertEquals(end.plusSeconds(72*3600L),b.now)
  b.quote("PREMIUM","monthly","mtn_momo");b.launch();b.reconcile("success");b.confirm()
  assertEquals(ZippleDemoBilling.Access.ACTIVE,b.access());assertTrue(b.subscription!!.ends.isAfter(end))
 }
}
