package cm.naxa.duo.offline
import java.util.UUID

data class NativeTaskOption(val action:String,val referenceId:String?=null)
data class NativeTaskRow(val id:String,val kind:String,val state:String,val version:Long,val dueAt:Long,val options:List<NativeTaskOption>)
data class NativeTaskCatalogue(val scope:OutboxScope,val rows:List<NativeTaskRow>,val nextCursor:String?=null)
data class NativeTaskCommand(val taskId:String,val eventId:String,val expectedVersion:Long,val action:String,val referenceId:String?)
data class NativeTaskReceipt(val scope:OutboxScope,val taskId:String,val eventId:String,val state:String,val version:Long,val status:String)
interface NativeTaskActionsHost:NativeWorkspaceHost {
 suspend fun taskActions(scope:OutboxScope):NativeTaskCatalogue?
 suspend fun taskActionsPage(scope:OutboxScope,cursor:String?):NativeTaskCatalogue?=if(cursor==null)taskActions(scope) else null
 suspend fun executeTask(scope:OutboxScope,command:NativeTaskCommand):NativeTaskReceipt?
}
// Online-only because assignment and evidence require current server authority; never queue fabricated confirmations.
class NativeTaskActions(private val host:NativeTaskActionsHost,private val scope:OutboxScope,private val clock:()->Long=System::currentTimeMillis){
 private val permission=when(scope.appId){"naxa-hotel"->"hotel.tasks.read";"campus237"->"campus.tasks.read";else->error("APP")}
 private val kinds=if(scope.appId=="naxa-hotel")setOf("cleaning","maintenance","booking_conflict","cash_review") else setOf("lesson_recovery","admission_conflict","library_return","administrative_followup")
 private fun current():NativeWorkspaceSession{val s=host.session.value?:error("SESSION");require(s.scope==scope&&s.expiresAt>clock()&&permission in s.permissions);return s}
 private fun valid(r:NativeTaskRow):Boolean=ScopedOutboxPolicy.canonicalId(r.id)&&r.kind in kinds&&r.state in setOf("open","assigned","in_progress")&&r.version in 0..9007199254740990L&&r.dueAt>=0&&r.options.size<=200&&r.options.distinct().size==r.options.size&&r.options.all{o->when(o.action){"assign"->r.state in setOf("open","assigned")&&o.referenceId?.let{ScopedOutboxPolicy.canonicalId(it)}==true;"start"->r.state=="assigned"&&o.referenceId==null;"complete"->r.state=="in_progress"&&o.referenceId?.let{ScopedOutboxPolicy.canonicalId(it)}==true;else->false}}
 suspend fun availablePage(cursor:String?=null):NativeTaskCatalogue{require(cursor==null||ScopedOutboxPolicy.canonicalId(cursor));val before=current();val result=host.taskActionsPage(scope,cursor)?:error("CATALOGUE");require(before==current()&&result.scope==scope&&result.rows.size<=200&&result.rows.map{it.id}.distinct().size==result.rows.size&&result.rows.all(::valid)&&(result.nextCursor==null||ScopedOutboxPolicy.canonicalId(result.nextCursor)&&result.nextCursor!=cursor));return result}
 suspend fun available():List<NativeTaskRow> = availablePage().rows
 suspend fun execute(row:NativeTaskRow,option:NativeTaskOption,cursor:String?=null):NativeTaskReceipt{
  val before=current();require(availablePage(cursor).rows.singleOrNull{it==row}!=null&&option in row.options&&before==current())
  val cmd=NativeTaskCommand(row.id,UUID.randomUUID().toString(),row.version,option.action,option.referenceId)
  val receipt=host.executeTask(scope,cmd)?:error("ACK_REQUIRED")
  val state=when(option.action){"assign"->"assigned";"start"->"in_progress";"complete"->"completed";else->error("ACTION")}
  require(before==current()&&receipt.scope==scope&&receipt.taskId==row.id&&receipt.eventId==cmd.eventId&&receipt.status=="committed"&&receipt.state==state&&receipt.version==row.version+1)
  return receipt
 }
}
