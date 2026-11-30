package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID

@Composable internal fun TenantDossiers(api:LoyableAuth,s:NativeSession,locale:String){
 val t=when(locale){"ar"->listOf("ملفاتي الإيجارية","تحديث ملفاتي","عرض البلاغات","عنوان البلاغ","تفاصيل البلاغ","إرسال البلاغ","مستلم","بانتظار إعادة تفعيل المؤجر","الطلب غير متاح");"en"->listOf("My rental records","Refresh my records","View reports","Report title","Report details","Send report","Received","Awaiting landlord reactivation","Request unavailable");"ff-CM"->listOf("Fiilde am","Hesɗitin fiilde","Hollu humpitooji","Tiitoonde humpito","Cifagol humpito","Neldu humpito","Jaɓaama","Nana sabbii","Heɓotaako");else->listOf("Mes dossiers locatifs","Actualiser mes dossiers","Voir les signalements","Titre du signalement","Détails du signalement","Envoyer le signalement","Reçu","En attente de réactivation du bailleur","Demande indisponible")}
 val scope=rememberCoroutineScope()
 var rows by remember{mutableStateOf(emptyList<JSONObject>())};var reports by remember{mutableStateOf(emptyList<JSONObject>())};var selected by remember{mutableStateOf("")};var title by remember{mutableStateOf("")};var description by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)};var pending by remember{mutableStateOf("")};var pendingKey by remember{mutableStateOf("")}
 suspend fun op(name:String,input:JSONObject=JSONObject())=withContext(Dispatchers.IO){api.property(s,name,input)}
 fun unpack(data:JSONObject):List<JSONObject>{val a=data.getJSONArray("rows");return (0 until a.length()).map{a.getJSONObject(it)}}
 fun run(action:suspend ()->Unit){busy=true;error=false;scope.launch{try{action()}catch(e:CancellationException){throw e}catch(e:Exception){error=true;reports=emptyList()}finally{busy=false}}}
 Text(t[0],style=MaterialTheme.typography.titleLarge)
 Button(enabled=!busy,onClick={run{rows=unpack(op("n5_dossiers"));if(rows.none{it.getString("lease_id")==selected}){selected="";reports=emptyList()}}},modifier=Modifier.testTag("n5-refresh")){Text(t[1])}
 for(row in rows){val id=row.getString("lease_id");TextButton(enabled=!busy,onClick={selected=id;reports=emptyList();title="";description="";pending="";pendingKey=""},modifier=Modifier.testTag("n5-lease-"+id)){Text(row.getString("landlord")+" — "+row.getString("unit")+" — "+row.getString("starts_on")+" / "+row.getString("ends_on"))}}
 if(selected.isNotEmpty()){
  Button(enabled=!busy,onClick={run{reports=unpack(op("n5_maintenance_list",JSONObject().put("lease_id",selected)))}}){Text(t[2])}
  OutlinedTextField(value=title,onValueChange={title=it.take(120)},enabled=!busy,label={Text(t[3])},modifier=Modifier.testTag("n5-title"))
  OutlinedTextField(value=description,onValueChange={description=it.take(2000)},enabled=!busy,label={Text(t[4])},modifier=Modifier.testTag("n5-description"))
  Button(enabled=!busy&&title.isNotBlank()&&description.trim().length>=10,onClick={run{val k=org.json.JSONArray(listOf(selected,title.trim(),description.trim())).toString();if(pendingKey!=k||pending.isEmpty()){pending=UUID.randomUUID().toString();pendingKey=k};op("n5_maintenance_create",JSONObject().put("event_id",pending).put("lease_id",selected).put("title",title.trim()).put("description",description.trim()));reports=unpack(op("n5_maintenance_list",JSONObject().put("lease_id",selected)));pending="";pendingKey="";title="";description=""}},modifier=Modifier.testTag("n5-send")){Text(t[5])}
  for(row in reports){Text(row.getString("title"));Text(row.getString("description"));Text(when(row.getString("state")){"received"->t[6];"awaiting_landlord_reactivation"->t[7];"qualified"->if(locale=="en")"Qualified" else "Qualifié";"clarification_requested"->if(locale=="en")"Clarification requested" else "Précisions demandées";"assigned"->if(locale=="en")"Assigned" else "Affecté";"in_progress"->if(locale=="en")"In progress" else "En cours";"work_completed"->if(locale=="en")"Work completed" else "Intervention terminée";"rework_requested"->if(locale=="en")"Rework requested" else "Reprise demandée";"closed"->if(locale=="en")"Closed" else "Clôturé";else->t[8]})}
 }
 if(error)Text(t[8])
}
