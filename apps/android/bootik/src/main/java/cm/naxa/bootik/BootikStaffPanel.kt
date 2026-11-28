package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID
@Composable fun BootikStaffPanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 var kind by remember{mutableStateOf("shift")};var member by remember{mutableStateOf("")};var day by remember{mutableStateOf("")};var start by remember{mutableStateOf("08:00")};var end by remember{mutableStateOf("17:00")};var rate by remember{mutableStateOf("")};var enabled by remember{mutableStateOf(false)};var sale by remember{mutableStateOf("")};var amount by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")};var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 fun rows(a:JSONArray?)=if(a==null)emptyList()else(0 until a.length()).map{a.getJSONObject(it)}
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p.put("activity_id",activity))
 suspend fun load(){data=call("staff-state")}
 fun run(block:suspend()->Unit){if(busy)return;busy=true;msg="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){msg="Opération non confirmée."}finally{busy=false}}}
 suspend fun save(){val p=JSONObject().put("kind",kind).put("member_id",member).put("reason",reason);when(kind){"shift"->p.put("day",day).put("start",start).put("end",end);"rule"->p.put("rate_bps",rate.toLong()).put("enabled",enabled);"commission"->p.put("checkout_id",sale);else->p.put("amount_fcfa",amount.toLong())};val fp=p.toString();val id=pending?.takeIf{it.first==fp}?.second?:UUID.randomUUID().toString().also{pending=fp to it};check(call("staff-action",p.put("request_id",id)).getString("event_id")==id);pending=null;msg="Événement RH enregistré.";try{load()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){data=null;msg="Enregistré. Rechargez les données."}}
 Text("Planning, commissions et primes",style=MaterialTheme.typography.titleMedium);Text("Registre confidentiel, aucun paiement automatique.")
 Button(enabled=!busy,onClick={run{load()}}){Text("Charger les données RH")}
 rows(data?.optJSONArray("members")).forEach{x->Row{RadioButton(member==x.getString("id"),{member=x.getString("id")},enabled=!busy);Text(x.getString("name"))}}
 listOf("shift" to "Planning","rule" to "Règle de commission","commission" to "Commission sur vente","bonus" to "Prime déclarée","advance" to "Avance déclarée").forEach{(v,l)->Row{RadioButton(kind==v,{kind=v},enabled=!busy);Text(l)}}
 when(kind){"shift"->{OutlinedTextField(day,{day=it},label={Text("Date AAAA-MM-JJ")});OutlinedTextField(start,{start=it},label={Text("Début HH:MM")});OutlinedTextField(end,{end=it},label={Text("Fin HH:MM")})};"rule"->{OutlinedTextField(rate,{rate=it},label={Text("Taux en points de base (100 = 1 %)")});Row{Checkbox(enabled,{enabled=it});Text("Activer")}};"commission"->{rows(data?.optJSONArray("purchases")).filter{it.getString("member_id")==member}.forEach{x->Row{RadioButton(sale==x.getString("id"),{sale=x.getString("id")});Text(x.optString("number")+" · "+x.getString("total_fcfa")+" FCFA")}}};else->OutlinedTextField(amount,{amount=it},label={Text("Montant déclaré FCFA")})}
 OutlinedTextField(reason,{if(it.length<=500)reason=it},label={Text("Motif RH")})
 Button(enabled=!busy&&member.isNotBlank()&&reason.trim().length>=3&&when(kind){"shift"->day.isNotBlank();"rule"->rate.toLongOrNull()!=null;"commission"->sale.isNotBlank();else->amount.toLongOrNull()!=null},onClick={run{save()}}){Text("Enregistrer l’événement RH")}
 rows(data?.optJSONArray("events")).forEach{x->val p=x.getJSONObject("payload");val label=rows(data?.optJSONArray("members")).find{it.getString("id")==x.getString("member_id")}?.getString("name")?:x.getString("member_id");Text(label+" · "+when(x.getString("kind")){"shift"->"Planning "+p.getString("day")+" "+p.getString("start")+"–"+p.getString("end");"rule"->"Règle "+p.getString("rate_bps")+" pb";"commission"->"Commission nette "+x.getString("adjusted_fcfa")+" FCFA";"bonus"->"Prime déclarée "+p.getString("amount_fcfa")+" FCFA";else->"Avance déclarée "+p.getString("amount_fcfa")+" FCFA"}+" · "+p.getString("reason"))};if(msg.isNotBlank())Text(msg)
}