package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID
@Composable internal fun MaintenanceReview(api:LoyableAuth,s:NativeSession,locale:String,id:String){MaintenanceReviewBody(s.role,locale,id){op,p->withContext(Dispatchers.IO){api.transverse(s,op,p)}}}
@Composable internal fun MaintenanceReviewBody(role:String,locale:String,id:String,invoke:suspend (String,JSONObject)->JSONObject){
 val t=when(locale){"ar"->listOf("عروض الأسعار والجودة","تحديث العروض","مؤشرات الموقع","الإصدار","القرار","الموافقة","طلب مراجعة","رفض","السبب","تأكيد","بانتظار الإرسال","الخدمة غير متاحة","الطلبات","المغلقة","إعادة العمل","متوسط الفرز","متوسط الإغلاق");"en"->listOf("Quotes and quality","Refresh quotes","Site metrics","Version","Decision","Approve","Request revision","Decline","Reason","Confirm","Transmission pending","Unavailable","Requests","Closed","Reworks","Mean triage","Mean closure");else->listOf("Devis et qualité","Actualiser les devis","Indicateurs du site","Version","Décision","Approuver","Demander une révision","Refuser","Motif","Confirmer","Transmission en attente","Service indisponible","Demandes","Clôturées","Reprises","Triage moyen","Clôture moyenne")}
 val scope=rememberCoroutineScope();var rows by remember(id){mutableStateOf(emptyList<JSONObject>())};var metrics by remember(id){mutableStateOf<JSONObject?>(null)};var selected by remember(id){mutableStateOf("")};var decision by remember(id){mutableStateOf("")};var reason by remember(id){mutableStateOf("")};var busy by remember(id){mutableStateOf(false)};var status by remember(id){mutableStateOf("")};var pending by remember(id){mutableStateOf("")};var pendingKey by remember(id){mutableStateOf("")}
 suspend fun call(op:String,p:JSONObject=JSONObject())=invoke(op,p.put("request_id",id))
 suspend fun load(){val a=call("n6_maintenance_quote_list").getJSONArray("rows");rows=(0 until a.length()).map{a.getJSONObject(it)}}
 fun run(f:suspend ()->Unit){if(busy)return;busy=true;status="";scope.launch{try{f()}catch(e:CancellationException){throw e}catch(e:Exception){rows=emptyList();metrics=null;selected="";status=t[11]}finally{busy=false}}}
 Text(t[0]);TextButton(enabled=!busy,onClick={run{load()}}){Text(t[1])};TextButton(enabled=!busy,onClick={run{metrics=call("n6_maintenance_quality")}}){Text(t[2])}
 metrics?.let{m->Text(t[12]+": "+m.optString("requests")+" · "+t[13]+": "+m.optString("closed")+" · "+t[14]+": "+m.optString("reworked"));Text(t[15]+": "+m.optString("avg_triage_hours","—")+" h ("+m.optString("triage_samples")+") · "+t[16]+": "+m.optString("avg_closure_hours","—")+" h ("+m.optString("closure_samples")+")")}
 rows.forEach{q->Text(t[3]+" "+q.optString("version","—")+" · "+q.optString("state"));q.optJSONObject("detail")?.let{d->Text(d.optString("diagnosis"));Text(d.optString("scope"));Text(d.optString("duration")+" · "+d.optString("warranty"));val lines=d.optJSONArray("lines");if(lines!=null)for(i in 0 until lines.length()){val l=lines.getJSONObject(i);Text(l.optString("label")+" · "+l.optString("quantity")+" × "+l.optString("unit_price")+" FCFA")}};Text(q.optString("amount")+" FCFA · "+q.optString("valid_until"));Text(q.optString("transmission","—"));if(role=="owner"&&!q.isNull("version")&&q.optString("state")=="submitted")TextButton(enabled=!busy,onClick={selected=q.getString("id");decision="";reason=""}){Text(t[4])}}
 if(selected.isNotBlank()){listOf("approved","revision_requested","declined").forEachIndexed{i,d->TextButton(onClick={decision=d}){Text(t[i+5]+(if(decision==d)" ✓" else ""))}};OutlinedTextField(value=reason,onValueChange={reason=it.take(500)},label={Text(t[8])});Button(enabled=!busy&&decision.isNotBlank()&&reason.trim().length>=3,onClick={run{val p=JSONObject().put("quote_id",selected).put("decision",decision).put("reason",reason.trim()).put("confirmed",true);val k=p.toString();if(pendingKey!=k||pending.isEmpty()){pendingKey=k;pending=UUID.randomUUID().toString()};val r=call("n6_maintenance_quote_decide",p.put("event_id",pending));require(r.optString("state")==decision);pending="";pendingKey="";selected="";decision="";reason="";status=t[10];load()}}){Text(t[9])}}
 if(status.isNotEmpty())Text(status)
}
