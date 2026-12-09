package cm.naxa.duo.offline
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
class NativeP04StatusTest{
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 @Test fun scopedStatusAndRevocation()=runBlocking{
  val s=OutboxScope("naxa-hotel",id(1),id(2),id(3),id(4))
  val host=object:NativeP04StatusHost{
   override val session=MutableStateFlow<NativeWorkspaceSession?>(NativeWorkspaceSession(s,setOf("p04.read.folio"),200))
   var revoked=false
   override suspend fun refresh(){}
   override suspend fun references(scope:OutboxScope)=emptyList<CommandV2>()
   override suspend fun send(command:CommandV2):CommandV2Receipt?=null
   override suspend fun p04Status(scope:OutboxScope):List<NativeP04Row>{if(revoked)session.value=null;return listOf(NativeP04Row(id(5),"folio","committed",90,s),NativeP04Row(id(6),"transfer","committed",90,s),NativeP04Row(id(7),"folio","committed",90,s),NativeP04Row(id(7),"folio","pending",90,s),NativeP04Row(id(8),"folio","committed",90,s.copy(siteId=id(9))))}
  }
  val p=NativeP04Status(host,s){100}
  assertEquals(listOf(id(5)),p.available().map{it.id})
  host.revoked=true
  assertTrue(runCatching{p.available()}.isFailure)
 }
}
