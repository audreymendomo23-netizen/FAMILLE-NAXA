package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
class LivingDirectDestinationTest{
 @Test fun explicitDestinationsAndRoleIsolation(){
  val common=setOf("faq","notifications","archive","support","explore")
  val ownerOnly=setOf("backup","security","subscription","collaborators")
  assertEquals(common,LivingDirectDestination.available("tenant").map{it.id}.toSet())
  assertEquals(common+ownerOnly,LivingDirectDestination.available("owner").map{it.id}.toSet())
  assertTrue(LivingDirectDestination.available("support").isEmpty())
  assertEquals(9,LivingDirectDestination.values().map{it.id}.distinct().size)
  assertTrue(LivingDirectDestination.EXPLORE in LivingDirectDestination.contextual("tenant",LivingRootDestination.HOME))
  assertEquals("FAQ",LivingDirectDestination.FAQ.title("fr"))
  assertEquals("الأسئلة الشائعة",LivingDirectDestination.FAQ.title("ar"))
 }
}
