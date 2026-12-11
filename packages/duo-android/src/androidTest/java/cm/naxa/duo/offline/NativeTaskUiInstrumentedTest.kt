package cm.naxa.duo.offline
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test

class NativeTaskUiInstrumentedTest {
 @get:Rule val rule=createAndroidComposeRule<ComponentActivity>()
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 private val app=if(InstrumentationRegistry.getInstrumentation().targetContext.packageName=="cm.naxa.naxahotel")"naxa-hotel" else "campus237"
 private val scope=OutboxScope(app,id(71),id(72),id(73),id(74))
 private val permission=if(app=="naxa-hotel")"hotel.tasks.read" else "campus.tasks.read"
 private val first=NativeTaskRow(id(75),if(app=="naxa-hotel")"cleaning" else "lesson_recovery","open",0,2000000000000,listOf(NativeTaskOption("assign",id(76))))
 private inner class Host:NativeTaskActionsHost {
  override val session=MutableStateFlow<NativeWorkspaceSession?>(NativeWorkspaceSession(scope,setOf(permission),System.currentTimeMillis()+600000))
  var rows=listOf(first)
  val commands=mutableListOf<NativeTaskCommand>()
  var deny=false
  var paged=false
  val second=first.copy(id=id(78),options=emptyList())
  override suspend fun refresh(){}
  override suspend fun references(scope:OutboxScope)=emptyList<CommandV2>()
  override suspend fun send(command:CommandV2):CommandV2Receipt?=null
  override suspend fun taskActions(scope:OutboxScope)=NativeTaskCatalogue(scope,rows,if(paged)first.id else null)
  override suspend fun taskActionsPage(scope:OutboxScope,cursor:String?)=if(cursor==null)taskActions(scope) else if(paged&&cursor==first.id)NativeTaskCatalogue(scope,listOf(second)) else null
  override suspend fun executeTask(scope:OutboxScope,command:NativeTaskCommand):NativeTaskReceipt?{
   commands.add(command)
   if(deny)return null
   val state=when(command.action){"assign"->"assigned";"start"->"in_progress";else->"completed"}
   rows=when(state){"assigned"->listOf(first.copy(state=state,version=1,options=listOf(NativeTaskOption("start"))));"in_progress"->listOf(first.copy(state=state,version=2,options=listOf(NativeTaskOption("complete",id(77)))));else->emptyList()}
   return NativeTaskReceipt(scope,command.taskId,command.eventId,state,command.expectedVersion+1,"committed")
  }
 }
 private fun mount(h:Host){val initial=h.session.value!!;rule.setContent{MaterialTheme{Column(Modifier.verticalScroll(rememberScrollState())){NativeTaskActionsPanel(h,initial)}}};rule.waitForIdle()}
 private fun tag(a:String,ref:String="")="native-task-"+first.id+"-"+a+"-"+ref
 private fun click(a:String,ref:String=""){rule.onNodeWithTag(tag(a,ref)).performScrollTo().performClick();rule.waitForIdle()}
 @Test fun interactiveAssignStartComplete(){
  val h=Host();mount(h)
  rule.onNodeWithText("À affecter").assertExists();rule.onNodeWithText("Échéance :",substring=true).assertExists()
  rule.onNodeWithText("English").performClick();rule.onNodeWithText("Operational actions").assertExists();rule.onNodeWithText("Unassigned").assertExists();rule.onNodeWithText("Due:",substring=true).assertExists()
  click("assign",id(76));rule.onNodeWithText("Assigned").assertExists();click("start");rule.onNodeWithText("In progress").assertExists();click("complete",id(77));rule.onNodeWithText("No open tasks").assertExists()
  rule.onNodeWithText("Action confirmed by server").assertExists()
  rule.runOnIdle{assertEquals(listOf("assign","start","complete"),h.commands.map{it.action});assertEquals(listOf(0L,1L,2L),h.commands.map{it.expectedVersion});assertEquals(id(77),h.commands.last().referenceId)}
 }
 @Test fun interactivePagination(){
  val h=Host();h.paged=true;mount(h)
  rule.onNodeWithText("Page suivante").performScrollTo().performClick();rule.waitForIdle()
  rule.onNodeWithText(h.second.id.takeLast(8),substring=true).assertExists()
  rule.onNodeWithTag(tag("assign",id(76))).assertDoesNotExist()
  rule.onNodeWithText("Première page").performScrollTo().performClick();rule.waitForIdle()
  rule.onNodeWithTag(tag("assign",id(76))).assertExists()
 }
 @Test fun rejectedActionAndRevocationRemoveControls(){
  val h=Host();h.deny=true;mount(h);click("assign",id(76))
  rule.onNodeWithText("Action indisponible ou à vérifier").assertExists()
  rule.onNodeWithText("Action confirmée par le serveur").assertDoesNotExist()
  rule.runOnIdle{h.session.value=null};rule.waitForIdle()
  rule.onNodeWithTag(tag("assign",id(76))).assertDoesNotExist()
  rule.onNodeWithText("Actions opérationnelles").assertDoesNotExist()
 }
}
