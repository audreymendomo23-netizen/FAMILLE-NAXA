package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
class LivingDirectDestinationTest{
 @Test fun explicitDestinationsAndRoleIsolation(){
  val common=setOf("faq","notifications","archive","support")
  val ownerOnly=setOf("backup","security","subscription","collaborators")
  assertEquals(common,LivingDirectDestination.available("tenant").map{it.id}.toSet())
  assertEquals(common+ownerOnly,LivingDirectDestination.available("owner").map{it.id}.toSet())
  assertTrue(LivingDirectDestination.available("support").isEmpty())
  assertEquals(8,LivingDirectDestination.values().map{it.id}.distinct().size)
  assertEquals("FAQ",LivingDirectDestination.FAQ.title("fr"))
  assertEquals("الأسئلة الشائعة",LivingDirectDestination.FAQ.title("ar"))
 }
}
