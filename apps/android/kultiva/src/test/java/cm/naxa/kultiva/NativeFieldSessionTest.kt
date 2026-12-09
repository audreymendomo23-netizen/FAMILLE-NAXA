package cm.naxa.kultiva
import org.junit.Assert.*
import org.junit.Test
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonArray
class NativeFieldSessionTest{
 private fun id(n:Int)="81000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 @Test fun explicitReviewAndIdentityBoundReceipt()=runBlocking{
  val scope=FinanceScope(id(1),id(2));val actor=id(9)
  val command=FarmCommand(id(3),"sector.herd.create",scope.siteId,id(4),name="H",crop="Bovin",date="2026-12-01",studioValue=10)
  val local=FarmState(outbox=listOf(command));var identity=NativeSiteSession(scope.siteId,scope.organizationId,actor,"field",1,true);var revision=0;var pushes=0
  val empty=JsonArray(emptyList());val port=object:NativeFieldPort{
   override fun session(token:String)=identity
   override fun view(token:String)=NativeFieldView(scope.siteId,scope.organizationId,revision,empty,empty,empty,empty,empty)
   override fun push(token:String,revision:Int,command:CanonicalNativeCommand):CanonicalNativeReceipt{
    pushes++;return CanonicalNativeReceipt(scope.siteId,scope.organizationId,command.id,1,"acknowledged",false,false)
   }
  }
  var saved:NativeReceiptCheckpoint?=null
  val controller=NativeFieldSessionController(scope,{"fixture"},port){a->
   assertEquals(actor,a)
   object:NativeFieldCheckpointPort{
    override suspend fun load()=saved
    override suspend fun save(expected:Long,next:NativeReceiptCheckpoint):Boolean{if((saved?.generation?:0L)!=expected)return false;saved=next;return true}
   }
  }
  assertTrue(runCatching{controller.confirm(local)}.isFailure)
  controller.prepare(local,command.id);revision=1
  assertTrue(runCatching{controller.confirm(local)}.isFailure);assertEquals(0,pushes)
  revision=0;controller.prepare(local,command.id);identity=identity.copy(roleVersion=2)
  assertTrue(runCatching{controller.confirm(local)}.isFailure);assertEquals(0,pushes)
  controller.prepare(local,command.id);controller.confirm(local);assertEquals(1L,saved!!.generation)
  revision=1;controller.prepare(local,command.id);controller.confirm(local);assertEquals(1L,saved!!.generation)
  assertEquals(2,pushes)
  identity=identity.copy(active=false);assertTrue(runCatching{controller.prepare(local,command.id)}.isFailure)
  Unit
 }
}
