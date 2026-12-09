package cm.naxa.duo.offline

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeWorkspaceInstrumentedTest {
 private val context=InstrumentationRegistry.getInstrumentation().targetContext
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 private val app=if(context.packageName=="cm.naxa.naxahotel") "naxa-hotel" else "campus237"
 private val action=if(app=="naxa-hotel") "room.transition" else "teacher.transition"
 private val scope=OutboxScope(app,id(10),id(11),id(12),id(13))
 private val cmd=CommandV2(scope,id(14),action,id(15),1)
 private class Host(initial:NativeWorkspaceSession,val command:CommandV2):NativeWorkspaceHost {
  override val session=MutableStateFlow<NativeWorkspaceSession?>(initial)
  var refs=listOf(command)
  var calls=0
  var response:suspend (CommandV2)->CommandV2Receipt?={CommandV2Receipt(it,"committed",it.expectedVersion+1)}
  override suspend fun refresh(){}
  override suspend fun references(scope:OutboxScope)=refs
  override suspend fun send(command:CommandV2):CommandV2Receipt? {calls++;return response(command)}
 }
 private fun host()=Host(NativeWorkspaceSession(scope,setOf(action),2000),cmd)
 private fun clear(){context.deleteDatabase("duo_business_outbox_v2.db")}
 @Test fun availableEnqueueReopenAndSync()=runBlocking {
  clear();val h=host()
  try{
   NativeBusinessWorkspace(context,h,scope){1000}.use{w->assertEquals(listOf(cmd),w.available());w.enqueue(cmd.commandId);assertEquals("pending",w.pending().single().state)}
   NativeBusinessWorkspace(context,h,scope){1000}.use{w->assertEquals(1,w.synchronize());assertEquals("acknowledged",w.pending().single().state);assertEquals(0,w.synchronize());assertEquals(1,h.calls)}
  }finally{clear()}
 }
 @Test fun wrongScopeAndDuplicateReferenceDenied()=runBlocking {
  clear();val h=host()
  try{NativeBusinessWorkspace(context,h,scope){1000}.use{w->
   h.refs=listOf(cmd,cmd,cmd.copy(scope=scope.copy(siteId=id(99))))
   assertTrue(w.available().isEmpty())
   assertTrue(runCatching{w.enqueue(cmd.commandId)}.isFailure)
   assertTrue(w.pending().isEmpty())
  }}finally{clear()}
 }
 @Test fun revocationDuringTransportAndWrongReceiptPreserveQueue()=runBlocking {
  clear();val h=host();val original=h.session.value
  try{NativeBusinessWorkspace(context,h,scope){1000}.use{w->
   w.enqueue(cmd.commandId)
   h.response={h.session.value=null;CommandV2Receipt(it,"committed",2)}
   assertEquals(0,w.synchronize());assertTrue(w.pending().isEmpty())
   h.session.value=original;assertEquals("pending",w.pending().single().state)
   h.response={CommandV2Receipt(it.copy(scope=scope.copy(deviceId=id(99))),"committed",2)}
   assertEquals(1,w.synchronize());assertEquals("retry",w.pending().single().state)
   h.response={CommandV2Receipt(it,"committed",2)}
   assertEquals(1,w.synchronize());assertEquals("acknowledged",w.pending().single().state)
  }}finally{clear()}
 }
}
