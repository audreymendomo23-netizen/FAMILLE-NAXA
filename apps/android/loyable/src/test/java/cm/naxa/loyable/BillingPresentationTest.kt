package cm.naxa.loyable

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class BillingPresentationTest {
 @Test fun rendersDoualaExpiryAcrossUtcMidnight() {
  assertEquals(billingExpiryLabel("2026-12-12","fr"),billingExpiryLabel("2026-12-11T23:30:00Z","fr"))
  assertNotEquals(billingExpiryLabel("2026-12-11","fr"),billingExpiryLabel("2026-12-11T23:30:00Z","fr"))
 }

 @Test fun omitsUnparseableAndMissingDates() {
  assertEquals("—",billingExpiryLabel(null,"fr"))
  assertEquals("—",billingExpiryLabel("not-an-instant","fr"))
 }
}
