package cm.naxa.zipple
import org.junit.Test
import org.junit.Assert.*

class ZippleDashboardPresentationTest {
 @Test fun confirmedSpecialistPresentationUsesDistinctLabels(){
  val roles=listOf("stock","plonge","security","accountant","sales")
  val fr=roles.map{zippleSpecialistHeading(it,false)}
  val en=roles.map{zippleSpecialistHeading(it,true)}
  assertEquals(roles.size,fr.map{it.first}.distinct().size)
  assertEquals(roles.size,en.map{it.first}.distinct().size)
  assertEquals("Gestion des stocks",fr[0].first)
  assertEquals("Security workspace",en[2].first)
  assertTrue(fr.all{it.second.isNotBlank()})
  assertEquals("Mes métiers",zippleSpecialistHeading("",false).first)
 }
}
