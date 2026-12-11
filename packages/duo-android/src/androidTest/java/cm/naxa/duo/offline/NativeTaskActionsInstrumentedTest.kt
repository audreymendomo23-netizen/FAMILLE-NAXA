package cm.naxa.duo.offline
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class NativeTaskActionsInstrumentedTest {
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 private val app=if(InstrumentationRegistry.getInstrumentation().targetContext.packageName=="cm.naxa.naxahotel")"naxa-hotel" else "campus237"
 private val scope=OutboxScope(app,id(20),id(21),id(22),id(23))
 private val permission=if(app=="naxa-hotel")"hotel.tasks.read" else "campus.tasks.read"
 private val first=NativeTaskRow(id(24),if(app=="naxa-hotel")"cleaning" else "lesson_recovery","open",0,1500,listOf(NativeTaskOption("assign",id(25))))
 private inner class Host:NativeTaskActionsHost {
  override val session=MutableStateFlow<NativeWorkspaceSession?>(NativeWorkspaceSession(scope,setOf(permission),2000))
  var catalogue=NativeTaskCatalogue(scope,listOf(first))
  var calls=0
  var response:suspend (NativeTaskCommand)->NativeTaskReceipt?={c->
   val state=when(c.action){"assign"->"assigned";"start"->"in_progress";else->"completed"}
   catalogue=NativeTaskCatalogue(scope,when(state){"assigned"->listOf(first.copy(state=state,version=1,options=listOf(NativeTaskOption("start"))));"in_progress"->listOf(first.copy(state=state,version=2,options=listOf(NativeTaskOption("complete",id(26)))));else->emptyList()})
   NativeTaskReceipt(scope,c.taskId,c.eventId,state,c.expectedVersion+1,"committed")
  }
  override suspend fun refresh(){}
  override suspend fun references(scope:OutboxScope)=emptyList<CommandV2>()
  override suspend fun send(command:CommandV2):CommandV2Receipt?=null
  override suspend fun taskActions(scope:OutboxScope)=catalogue
  override suspend fun executeTask(scope:OutboxScope,command:NativeTaskCommand):NativeTaskReceipt?{calls++;return response(command)}
 }
 @Test fun assignStartComplete()=runBlocking {
  val h=Host();val engine=NativeTaskActions(h,scope){1000}
  for(action in listOf("assign","start","complete")){val row=engine.available().single();val option=row.options.single();assertEquals(action,option.action);assertEquals("committed",engine.execute(row,option).status)}
  assertTrue(engine.available().isEmpty());assertEquals(3,h.calls)
 }
 @Test fun wrongScopeDuplicateAndStaleOptionsDenied()=runBlocking {
  val h=Host();val engine=NativeTaskActions(h,scope){1000}
  h.catalogue=NativeTaskCatalogue(scope.copy(siteId=id(99)),listOf(first));assertTrue(runCatching{engine.available()}.isFailure)
  h.catalogue=NativeTaskCatalogue(scope,listOf(first,first));assertTrue(runCatching{engine.available()}.isFailure)
  h.catalogue=NativeTaskCatalogue(scope,listOf(first.copy(version=1)));assertTrue(runCatching{engine.execute(first,first.options.single())}.isFailure)
  assertEquals(0,h.calls)
 }
 @Test fun wrongReceiptAndRevokedSessionDenied()=runBlocking {
  val h=Host();val engine=NativeTaskActions(h,scope){1000};val original=h.session.value
  h.response={c->NativeTaskReceipt(scope.copy(deviceId=id(99)),c.taskId,c.eventId,"assigned",1,"committed")}
  assertTrue(runCatching{engine.execute(first,first.options.single())}.isFailure)
  h.response={c->h.session.value=null;NativeTaskReceipt(scope,c.taskId,c.eventId,"assigned",1,"committed")}
  assertTrue(runCatching{engine.execute(first,first.options.single())}.isFailure);assertTrue(runCatching{engine.available()}.isFailure)
  h.session.value=original;assertTrue(runCatching{NativeTaskActions(h,scope){2000}.available()}.isFailure)
 }
}
