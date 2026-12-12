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

 @Test fun registryHasFiveUniqueRootsAndRoleScopedShortcuts(){
  assertEquals((0..4).toList(),LivingRootDestination.values().map{it.index})
  assertEquals(7,LivingShortcut.values().map{it.id}.toSet().size)
  LivingShortcut.values().forEach{shortcut->
   assertTrue(LivingShortcut.allowed(shortcut.id,shortcut.destination.index,shortcut.role))
   assertFalse(LivingShortcut.allowed(shortcut.id,shortcut.destination.index,if(shortcut.role=="owner")"tenant" else "owner"))
   assertFalse(LivingShortcut.allowed(shortcut.id,0,shortcut.role))
  }
  assertFalse(LivingShortcut.allowed("unknown",1,"owner"))
 }
 @Test fun directStackRejectsForbiddenRoleAndStaleClose(){
  val origin=LivingRootNavigation().navigate(2)
  assertEquals(origin,origin.openDirect(LivingDirectDestination.SECURITY,"tenant"))
  assertEquals(origin,origin.openDirect(LivingDirectDestination.FAQ,"support"))
  val faq=origin.openDirect(LivingDirectDestination.FAQ,"tenant")
  val second=faq.openDirect(LivingDirectDestination.SUPPORT,"tenant")
  assertEquals(listOf(LivingDirectDestination.FAQ,LivingDirectDestination.SUPPORT),second.directStack)
  assertEquals(second,second.closeDirect(faq.revision))
  assertEquals(second,second.back(second.revision))
  val popped=second.closeDirect(second.revision)
  assertEquals(listOf(LivingDirectDestination.FAQ),popped.directStack)
  val closed=popped.closeDirect(popped.revision)
  assertTrue(closed.directStack.isEmpty())
  assertEquals(2,closed.selected)
  assertEquals(0,closed.back(closed.revision).selected)
 }
 @Test fun rootNavigationClearsDirectAndRejectsInvalidShortcutAtomically(){
  val original=LivingRootNavigation().navigate(1,"unit").openDirect(LivingDirectDestination.FAQ,"owner")
  assertEquals(original,original.navigate(3,"unit"))
  assertEquals(original,original.navigate(8))
  assertEquals(original,original.navigate(1,"unknown"))
  val next=original.navigate(2,"expense")
  assertTrue(next.directStack.isEmpty())
  assertEquals("expense" to 2,next.request)
  assertEquals(next,next.closeDirect(original.revision))
 }
 @Test fun accountRetainsOriginAndRepeatedDirectDoesNotDuplicate(){
  val account=LivingRootNavigation().navigate(3).navigate(4).navigate(4)
  assertEquals(listOf(LivingRootDestination.HOME,LivingRootDestination.SERVICES,LivingRootDestination.ACCOUNT),account.history)
  val a=account.openDirect(LivingDirectDestination.FAQ,"owner")
  val b=a.openDirect(LivingDirectDestination.ARCHIVE,"owner").openDirect(LivingDirectDestination.FAQ,"owner")
  assertEquals(listOf(LivingDirectDestination.FAQ),b.directStack)
  val closed=b.closeDirect(b.revision)
  assertEquals(3,closed.back(closed.revision).selected)
 }
 @Test fun scrollResetOnlyForExplicitEntryNotBackOrDirectReturn(){
  val finance=LivingRootNavigation().navigate(2)
  val account=finance.navigate(4)
  assertEquals(finance.scrollResetSerial+1,account.scrollResetSerial)
  val faq=account.openDirect(LivingDirectDestination.FAQ,"owner")
  assertEquals(account.scrollResetSerial,faq.scrollResetSerial)
  val closed=faq.closeDirect(faq.revision)
  assertEquals(account.scrollResetSerial,closed.scrollResetSerial)
  val returned=closed.back(closed.revision)
  assertEquals(2,returned.selected)
  assertEquals(account.scrollResetSerial,returned.scrollResetSerial)
  assertEquals(returned,returned.navigate(99))
  assertEquals(returned.scrollResetSerial+1,returned.navigate(2).scrollResetSerial)
 }
 @Test fun contextualMenuUsesOnlyEligibleDestinationsAndUniqueShortcuts(){
  assertEquals(listOf("receipt","unit","expense"),LivingShortcut.available("owner").map{it.id})
  assertEquals(listOf("rent","home","maintenance","declaration"),LivingShortcut.available("tenant").map{it.id})
  for(role in listOf("owner","tenant","support","manager","associate")){
   for(root in LivingRootDestination.values()){
    val shortcuts=LivingShortcut.contextual(role,root)
    val direct=LivingDirectDestination.contextual(role,root)
    assertEquals(shortcuts.size,shortcuts.map{it.id}.toSet().size)
    assertEquals(direct.size,direct.map{it.id}.toSet().size)
    assertTrue(shortcuts.all{LivingShortcut.allowed(it.id,it.destination.index,role)&&(root==LivingRootDestination.HOME||it.destination==root)})
    assertTrue(direct.all{it.allowed(role)})
    if(role!="owner"&&role!="tenant"){assertTrue(shortcuts.isEmpty());assertTrue(direct.isEmpty())}
   }
  }
  assertEquals(listOf("receipt","expense"),LivingShortcut.contextual("owner",LivingRootDestination.FINANCE).map{it.id})
  assertEquals(listOf("maintenance"),LivingShortcut.contextual("tenant",LivingRootDestination.SERVICES).map{it.id})
  assertEquals(listOf(LivingDirectDestination.SUPPORT),LivingDirectDestination.contextual("tenant",LivingRootDestination.SERVICES))
 }
}
