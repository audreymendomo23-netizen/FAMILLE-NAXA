package cm.naxa.bootik
import org.junit.Assert.*
import org.junit.Test
class BootikProfessionalNavigationTest {
 @Test fun reorderDoesNotGrantOrRemoveDestinations(){
  for(role in listOf("promoteur","manager","staff"))for(f in BootikAccountCatalog.nativeFunctions.map{it.first}+listOf("unknown",null)){
   val before=BootikWorkspacePolicy.routes(role).map{it.id}
   val after=BootikWorkspacePolicy.ordered(role,f).map{it.id}
   assertEquals("overview",after.first());assertEquals(before.size,after.size);assertEquals(before.toSet(),after.toSet())
  }
  assertEquals(listOf("overview","stock","catalog","purchases"),BootikWorkspacePolicy.ordered("manager","stock_manager").take(4).map{it.id})
 }
}
