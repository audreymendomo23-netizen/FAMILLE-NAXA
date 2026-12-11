package cm.naxa.duo.offline
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class NativeOfflineEnduranceInstrumentedTest {
 private val context=InstrumentationRegistry.getInstrumentation().targetContext
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 private val app=if(context.packageName=="cm.naxa.naxahotel")"naxa-hotel" else "campus237"
 private val action=if(app=="naxa-hotel")"room.transition" else "teacher.transition"
 private val scope=OutboxScope(app,id(91),id(92),id(93),id(94))
 private val command=CommandV2(scope,id(95),action,id(96),1)
 @Test fun accelerated72hPersistenceAndVerifiedReconnect()=runBlocking {
  // Real Room file and reopen; virtual elapsed time only, not 72 elapsed wall-clock hours.
  val dbName="duo_business_outbox_v2.db";context.deleteDatabase(dbName)
  var now=1000L;var connected=false;var calls=0
  val sessions=MutableStateFlow<NativeWorkspaceSession?>(NativeWorkspaceSession(scope,setOf(action),now+3600000))
  val host=object:NativeWorkspaceHost{
   override val session=sessions
   override suspend fun refresh(){}
   override suspend fun references(scope:OutboxScope)=listOf(command)
   override suspend fun send(command:CommandV2):CommandV2Receipt?{calls++;if(!connected)throw java.io.IOException("offline fixture");return CommandV2Receipt(command,"committed",command.expectedVersion+1)}
  }
  try{
   NativeBusinessWorkspace(context,host,scope){now}.use{w->w.enqueue(command.commandId);assertEquals(1,w.synchronize());assertEquals("retry",w.pending().single().state)}
   now+=72L*60*60*1000
   NativeBusinessWorkspace(context,host,scope){now}.use{w->assertTrue(w.pending().isEmpty());assertEquals(0,w.synchronize());assertEquals(1,calls)}
   sessions.value=NativeWorkspaceSession(scope.copy(deviceId=id(99)),setOf(action),now+3600000)
   NativeBusinessWorkspace(context,host,scope.copy(deviceId=id(99))){now}.use{w->assertTrue(w.pending().isEmpty())}
   sessions.value=NativeWorkspaceSession(scope,setOf(action),now+3600000)
   NativeBusinessWorkspace(context,host,scope){now}.use{w->assertEquals("retry",w.pending().single().state);connected=true;assertEquals(1,w.synchronize());assertEquals("acknowledged",w.pending().single().state);assertEquals(0,w.synchronize());assertEquals(2,calls)}
  }finally{context.deleteDatabase(dbName)}
 }
}
