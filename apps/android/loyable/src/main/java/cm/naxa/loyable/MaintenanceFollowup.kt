package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID
@Composable internal fun MaintenanceFollowup(api:LoyableAuth,s:NativeSession,locale:String,id:String){
 val t=when(locale){"ar"->listOf("متابعة الصيانة","تحديث","طلب توضيح","رد","ملاحظة داخلية","اقتراح زيارة","إلغاء الزيارة","تقرير المستأجر","مرحلة العمل","إثبات قبل","إثبات أثناء","إثبات بعد","الوصف","البداية ISO","النهاية ISO","مرجع المرفق","تأكيد","تم التأكيد","الخدمة غير متاحة");"en"->listOf("Maintenance follow-up","Refresh","Request clarification","Reply","Internal note","Propose visit","Cancel visit","Tenant report","Work step","Before proof","During proof","After proof","Description","Start ISO","End ISO","Attachment reference","Confirm","Confirmed","Unavailable");else->listOf("Suivi de maintenance","Actualiser le suivi","Demander des précisions","Répondre","Note interne","Proposer une visite","Annuler la visite","Compte rendu locataire","Étape de travaux","Preuve avant","Preuve pendant","Preuve après","Description","Début ISO","Fin ISO","Référence du justificatif","Confirmer","Action confirmée","Service indisponible")}
 val kinds=listOf("clarification_request","clarification_reply","internal_note","visit","visit_cancel","tenant_report","work_step","proof_before","proof_during","proof_after")
 val scope=rememberCoroutineScope();var rows by remember(id){mutableStateOf(emptyList<JSONObject>())};var state by remember(id){mutableStateOf("")};var kind by remember(id){mutableStateOf("")};var body by remember(id){mutableStateOf("")};var start by remember(id){mutableStateOf("")};var end by remember(id){mutableStateOf("")};var attachment by remember(id){mutableStateOf("")};var busy by remember(id){mutableStateOf(false)};var status by remember(id){mutableStateOf("")};var pending by remember(id){mutableStateOf("")};var pendingKey by remember(id){mutableStateOf("")}
 suspend fun call(op:String,p:JSONObject)=withContext(Dispatchers.IO){api.transverse(s,op,p.put("request_id",id))}
 suspend fun load(){val d=call("n6_maintenance_history",JSONObject());val a=d.getJSONArray("rows");rows=(0 until a.length()).map{a.getJSONObject(it)};state=d.getString("state")}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;status="";scope.launch{try{block()}catch(e:CancellationException){throw e}catch(e:Exception){rows=emptyList();state="";status=t[18]}finally{busy=false}}}
 val allowed=when{ s.role=="tenant"->if(state=="clarification_requested")listOf("clarification_reply")else emptyList(); state=="closed"->if(s.role=="owner")listOf("tenant_report")else emptyList();state.isEmpty()->emptyList();else->buildList{if(state=="clarification_requested")add("clarification_request");add("internal_note");if(s.role in listOf("owner","manager")&&state in listOf("qualified","assigned","in_progress","rework_requested")){add("visit");add("visit_cancel")};if(state in listOf("in_progress","rework_requested"))add("work_step");if(state in listOf("qualified","assigned","rework_requested"))add("proof_before");if(state=="in_progress"){add("proof_during");add("proof_after")};if(state=="work_completed")add("proof_after")}}
 LaunchedEffect(id,s.access){run{load()}}
 Text(t[0]);TextButton(enabled=!busy,onClick={run{load()}}){Text(t[1])}
 if(state.isNotEmpty())LoyableAttachments(api,s,locale,"maintenance_proof",id)
 if(state.isNotEmpty()&&s.role in listOf("owner","manager"))MaintenanceReview(api,s,locale,id)
 rows.forEach{r->Text(t.getOrElse(kinds.indexOf(r.optString("kind"))+2){r.optString("kind")});Text(r.optString("body"));Text(r.optString("created_at")+" "+r.optString("starts_at","")+" "+r.optString("ends_at","")+" "+r.optString("attachment_id",""))}
 allowed.forEach{k->TextButton(enabled=!busy,onClick={kind=k}){Text(t[kinds.indexOf(k)+2])}}
 if(kind in allowed){OutlinedTextField(value=body,onValueChange={body=it.take(2000)},label={Text(t[12])});if(kind=="visit"){OutlinedTextField(value=start,onValueChange={start=it},label={Text(t[13])});OutlinedTextField(value=end,onValueChange={end=it},label={Text(t[14])})};if(kind.startsWith("proof_"))OutlinedTextField(value=attachment,onValueChange={attachment=it},label={Text(t[15])})
 Button(enabled=!busy&&body.trim().length>=3&&(kind!="visit"||start.isNotBlank()&&end.isNotBlank())&&(!kind.startsWith("proof_")||attachment.isNotBlank()),onClick={run{val p=JSONObject().put("kind",kind).put("body",body.trim()).put("confirmed",true);if(kind=="visit")p.put("starts_at",start).put("ends_at",end);if(kind.startsWith("proof_"))p.put("attachment_id",attachment);val key=p.toString();if(pendingKey!=key||pending.isEmpty()){pendingKey=key;pending=UUID.randomUUID().toString()};call("n6_maintenance_followup_add",p.put("event_id",pending));pending="";pendingKey="";kind="";body="";status=t[17];load()}}){Text(t[16])}}
 if(status.isNotEmpty())Text(status)
}
