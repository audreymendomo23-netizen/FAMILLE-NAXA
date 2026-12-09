package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
class LivingRootNavigationTest{
 @Test fun propertyShortcutCommitsTogether(){
  val state=LivingRootNavigation().navigate(1,"unit")
  assertEquals(1,state.selected)
  assertEquals("unit" to 1,state.request)
  val repeat=state.navigate(1,"unit")
  assertEquals("unit" to 2,repeat.request)
  assertEquals(1,repeat.selected)
 }
 @Test fun staleBackCannotOverwriteNewerClick(){
  val finance=LivingRootNavigation().navigate(2)
  val account=finance.navigate(4)
  val next=account.navigate(1,"unit")
  assertEquals(next,next.back(account.revision))
  assertEquals(2,account.back(account.revision).selected)
  assertEquals(0,next.back(next.revision).selected)
 }
 @Test fun openingSecondaryInvalidatesOldGestureAndPreservesOrigin(){
  val origin=LivingRootNavigation().navigate(2)
  val secondary=origin.clearRequest()
  assertEquals(2,secondary.back(origin.revision).selected)
  assertNull(secondary.request)
 }
}
