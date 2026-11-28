package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID
@Composable fun BootikWheelDraft(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var name by remember{mutableStateOf("")};var terms by remember{mutableStateOf("")};var labels by remember{mutableStateOf(listOf("",""))};var weights by remember{mutableStateOf(listOf("1","1"))};var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p.put("activity_id",activity))
 fun run(block:suspend()->Unit){if(busy)return;busy=true;msg="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){msg="Opération non confirmée."}finally{busy=false}}}
 Text("Roue promotionnelle — préparation",style=MaterialTheme.typography.titleMedium);Text("Brouillons uniquement, tirage non activé.")
 Button(enabled=!busy,onClick={run{data=call("wheel-state")}}){Text("Charger les campagnes")}
 if(session.role=="promoteur"){OutlinedTextField(name,{name=it},label={Text("Nom de la campagne")});OutlinedTextField(terms,{if(it.length<=2000)terms=it},label={Text("Règlement proposé")});labels.indices.forEach{i->OutlinedTextField(labels[i],{v->labels=labels.mapIndexed{j,x->if(i==j)v else x}},label={Text("Lot "+(i+1))});OutlinedTextField(weights[i],{v->weights=weights.mapIndexed{j,x->if(i==j)v else x}},label={Text("Poids proposé")})};Button(enabled=!busy&&labels.size<12,onClick={labels=labels+"";weights=weights+"1"}){Text("Ajouter un lot")};Button(enabled=!busy&&name.trim().length>=2&&terms.trim().length>=30&&labels.all{it.trim().length>=2}&&weights.all{it.toIntOrNull() in 1..10000},onClick={run{val arr=JSONArray();labels.indices.forEach{i->arr.put(JSONObject().put("label",labels[i]).put("weight",weights[i].toInt()))};val p=JSONObject().put("name",name).put("terms",terms).put("prizes",arr);val fp=p.toString();val id=pending?.takeIf{it.first==fp}?.second?:UUID.randomUUID().toString().also{pending=fp to it};check(call("wheel-draft",p.put("request_id",id)).getString("event_id")==id);pending=null;msg="Brouillon enregistré.";data=call("wheel-state")}}){Text("Enregistrer le brouillon")}}
 data?.optJSONArray("drafts")?.let{a->(0 until a.length()).forEach{val x=a.getJSONObject(it);Text(x.getString("name")+" · En attente de validation")}};if(msg.isNotBlank())Text(msg)
}
@Composable fun BootikSupportTickets(api:BootikApi,session:BootikSession,site:String){
 val scope=rememberCoroutineScope();var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var ticket by remember{mutableStateOf("")};var note by remember{mutableStateOf("")};var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p)
 fun run(block:suspend()->Unit){if(busy)return;busy=true;msg="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){msg="Opération non confirmée."}finally{busy=false}}}
 Text("FAQ et suivi des demandes",style=MaterialTheme.typography.titleMedium);Text("Caisse : créer une demande Assistance et préciser le reçu. Ne jamais transmettre de PIN. Mobile Money déclaré : rapprochement nécessaire. Synchronisation : conserver les opérations en attente.");Text("Messages enregistrés dans BOOTIK ; support central non confirmé.")
 Button(enabled=!busy,onClick={run{data=call("support-state")}}){Text("Charger mes tickets")}
 data?.optJSONArray("tickets")?.let{a->(0 until a.length()).forEach{val t=a.getJSONObject(it);Text(t.getString("id")+" · "+t.getString("state"));val messages=t.getJSONArray("messages");(0 until messages.length()).forEach{Text(messages.getJSONObject(it).getString("message"))};if(t.getString("state")=="requested")Row{RadioButton(ticket==t.getString("id"),{ticket=t.getString("id")},enabled=!busy);Text("Sélectionner ce ticket")}}}
 if(ticket.isNotBlank()){OutlinedTextField(note,{if(it.length<=2000)note=it},label={Text("Message de suivi")});Button(enabled=!busy&&note.trim().length>=3,onClick={run{val p=JSONObject().put("ticket_id",ticket).put("message",note);val fp=p.toString();val id=pending?.takeIf{it.first==fp}?.second?:UUID.randomUUID().toString().also{pending=fp to it};check(call("support-message",p.put("request_id",id)).getString("event_id")==id);pending=null;note="";msg="Message enregistré.";data=call("support-state")}}){Text("Enregistrer le message")}}
 if(msg.isNotBlank())Text(msg)
}
