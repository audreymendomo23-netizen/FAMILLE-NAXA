package cm.naxa.bootik
import org.junit.Test
import org.junit.Assert.*
class BootikWorkspacePolicyTest {
 @Test fun roleRoutesStayDistinctWithoutNewPermissions(){
  assertEquals(12,BootikWorkspacePolicy.routes("promoteur").size)
  assertEquals(12,BootikWorkspacePolicy.routes("manager").size)
  assertEquals(8,BootikWorkspacePolicy.routes("staff").size)
  assertEquals(4,BootikWorkspacePolicy.routes("staff").take(4).size)
  for(id in listOf("catalog","finance","customers","purchases","unknown"))assertEquals("overview",BootikWorkspacePolicy.safe("staff",id))
  assertEquals("profile",BootikWorkspacePolicy.safe("staff","profile"))
  assertEquals("Mes droits",BootikWorkspacePolicy.routes("staff").first{it.id=="billing"}.label)
  assertEquals(3,listOf("promoteur","manager","staff").map{BootikWorkspacePolicy.title(it)}.toSet().size)
 }
 @Test fun compactNavigationPreservesEveryRoute(){for(role in listOf("promoteur","manager","staff"))for(f in listOf(null,"director","site_manager","stock_manager","buyer","cashier","accountant","auditor","delivery","territory_manager","sales","picker","collection","crm","unknown")){val primary=BootikWorkspacePolicy.primary(role,f);val secondary=BootikWorkspacePolicy.secondary(role,f);assertEquals(4,primary.size);assertEquals(BootikWorkspacePolicy.ordered(role,f),primary+secondary);assertEquals(BootikWorkspacePolicy.routes(role).map{it.id}.toSet(),(primary+secondary).map{it.id}.toSet());assertEquals((primary+secondary).size,(primary+secondary).distinctBy{it.id}.size)}}
}
