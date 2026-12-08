package cm.naxa.bootik
import org.junit.Assert.*
import org.junit.Test
class BootikOrganizationPolicyTest {
 @Test fun modesDoNotGrantAccess(){
  assertEquals(3,BootikOrganizationPolicy.choices("promoteur").size)
  assertTrue(BootikOrganizationPolicy.choices("staff").isEmpty())
  assertNull(BootikOrganizationPolicy.resolve("manager","solo",listOf("cash")))
  assertNull(BootikOrganizationPolicy.resolve("promoteur","unknown",listOf("cash")))
  assertEquals(listOf("cash"),BootikOrganizationPolicy.resolve("promoteur","solo",listOf("cash"))?.quick)
  assertEquals("b",BootikOrganizationPolicy.siteSelection(listOf("a","b"),"b"))
  assertNull(BootikOrganizationPolicy.siteSelection(listOf("a"),"other"))
 }
}
