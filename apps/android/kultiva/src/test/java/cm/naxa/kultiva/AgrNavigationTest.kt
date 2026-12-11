package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class AgrNavigationTest {
 @Test fun allMenusHaveUniqueDestinationsAndTitles(){
    assertEquals(8,AgrNavigation.spaces.size)
    assertEquals(9,AgrNavigation.farm.size)
    assertEquals(5,AgrNavigation.market.size)
    val studio=setOf("libraryEvidence","twinEvidence","guides","academyEvidence","quiz","labEvidence","germination","protocol","sectors","nursery","irrigation","doctorEvidence","doctor","expertsEvidence","care","learning","coachEvidence","coach")
    val leaves=AgrNavigation.groups.values.flatten().map{it.route}.toSet()
    assertEquals(studio,leaves.filter{it.startsWith("studio:")}.map{it.substringAfter(":")}.toSet())
    assertTrue(leaves.all{AgrNavigation.title(it).isNotBlank()})
    assertTrue(AgrNavigation.groups.values.all{it.map{v->v.route}.distinct().size==it.size})
    assertTrue(AgrNavigation.spaces.all{it.route in AgrNavigation.groups})
 }
}
