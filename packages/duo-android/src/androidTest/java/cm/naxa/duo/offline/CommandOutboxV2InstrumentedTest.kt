package cm.naxa.duo.offline
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class CommandOutboxV2InstrumentedTest {
 private val context=InstrumentationRegistry.getInstrumentation().targetContext
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 private val scope=OutboxScope("naxa-hotel",id(1),id(2),id(3),id(4))
 private val command=CommandV2(scope,id(5),"room.transition",id(6),1)
 @Test fun reopenAndScopedRows()=runBlocking {
  val name="duo-v2-instrumented.db";context.deleteDatabase(name)
  try{
   Room.databaseBuilder(context,CommandOutboxV2Db::class.java,name).build().withRoom { db -> CommandOutboxV2(db.commands(),scope){true}.enqueue(command) }
   Room.databaseBuilder(context,CommandOutboxV2Db::class.java,name).build().withRoom { db ->
    assertEquals("pending",CommandOutboxV2(db.commands(),scope){true}.list().single().state)
    assertTrue(CommandOutboxV2(db.commands(),scope.copy(deviceId=id(9))){true}.list().isEmpty())
   }
  }finally{context.deleteDatabase(name)}
 }
 @Test fun boundReceiptAndRevision()=runBlocking {
  Room.inMemoryDatabaseBuilder(context,CommandOutboxV2Db::class.java).build().withRoom { db ->
   val q=CommandOutboxV2(db.commands(),scope){true};q.enqueue(command)
   assertTrue(q.applyReceipt(command,CommandV2Receipt(command.copy(scope=scope.copy(deviceId=id(9))),"committed",2),0))
   assertEquals("retry",q.list().single().state)
   assertFalse(q.applyReceipt(command,CommandV2Receipt(command,"committed",2),0))
   assertTrue(q.applyReceipt(command,CommandV2Receipt(command,"committed",2),1))
   assertEquals("acknowledged",q.list().single().state)
   assertFalse(q.applyReceipt(command,CommandV2Receipt(command,"conflict"),2))
  }
 }
 @Test fun revokedPermissionPreservesQueue()=runBlocking {
  Room.inMemoryDatabaseBuilder(context,CommandOutboxV2Db::class.java).build().withRoom { db ->
   var active=true;val q=CommandOutboxV2(db.commands(),scope){active};q.enqueue(command);active=false
   assertTrue(q.list().isEmpty());assertFalse(q.applyReceipt(command,CommandV2Receipt(command,"committed",2),0))
   active=true;assertEquals("pending",q.list().single().state)
  }
 }
}
