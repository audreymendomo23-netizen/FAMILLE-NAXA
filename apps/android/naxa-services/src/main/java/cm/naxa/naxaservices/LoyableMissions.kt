package cm.naxa.naxaservices
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import cm.naxa.naxaservices.auth.AuthApi
import cm.naxa.naxaservices.auth.AuthSession
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID
@Composable internal fun LoyableMissions(modifier:Modifier,api:AuthApi,session:AuthSession,onBack:()->Unit){
 val scope=rememberCoroutineScope();var rows by remember{mutableStateOf(emptyList<JSONObject>())};var selected by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")};var diagnosis by remember{mutableStateOf("")};var works by remember{mutableStateOf("")};var duration by remember{mutableStateOf("")};var warranty by remember{mutableStateOf("")};var valid by remember{mutableStateOf("")};var label by remember{mutableStateOf("")};var quantity by remember{mutableStateOf("")};var price by remember{mutableStateOf("")};var category by remember{mutableStateOf("labor")};var lines by remember{mutableStateOf(emptyList<JSONObject>())};var chat by remember{mutableStateOf("")};var key by remember{mutableStateOf("")};var event by remember{mutableStateOf("")}
 suspend fun load(){val a=api.loyableMaintenance(session,"missions").getJSONArray("rows");rows=(0 until a.length()).map{a.getJSONObject(it)};selected=selected?.let{old->rows.find{it.optString("id")==old.optString("id")&&it.optString("provider_id")==old.optString("provider_id")}}}
 fun run(f:suspend ()->Unit){if(busy)return;busy=true;message="";scope.launch{try{f()}catch(e:CancellationException){throw e}catch(e:Exception){message="Opération non confirmée. Actualisez les missions."}finally{busy=false}}}
 suspend fun send(op:String,p:JSONObject){val m=requireNotNull(selected);p.put("mission_id",m.getString("id")).put("provider_id",m.getString("provider_id")).put("confirmed",true);val k=op+p.toString();if(k!=key||event.isBlank()){key=k;event=UUID.randomUUID().toString()};val r=api.loyableMaintenance(session,op,p.put("event_id",event));message="Enregistré — transmission : "+r.getString("transmission");key="";event="";load()}
 Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  TextButton(onClick=onBack){Text("Retour")};Text("Missions LOYABLE",style=MaterialTheme.typography.titleLarge);Button(enabled=!busy,onClick={run{load()}}){Text("Actualiser les missions")}
  rows.forEach{m->TextButton(onClick={selected=m;reason="";lines=emptyList()}){Text(m.optString("description")+" · "+m.optString("state"))}}
  selected?.let{m->Text(m.optString("category")+" · "+m.optString("city")+" · "+m.optString("state"));OutlinedTextField(value=reason,onValueChange={reason=it.take(500)},label={Text("Motif / compte rendu")});val st=m.optString("state")
  (if(st=="offered")listOf("accepted" to "Accepter","refused" to "Refuser")else if(st=="accepted")listOf("completed" to "Terminer")else emptyList()).forEach{(value,title)->Button(enabled=!busy&&reason.trim().length>=3,onClick={run{send("decide",JSONObject().put("state",value).put("reason",reason.trim()))}}){Text(title)}}
  m.optJSONArray("quotes")?.let{qs->for(i in 0 until qs.length()){val q=qs.getJSONObject(i);Text("Devis "+q.optString("version")+" · "+q.optString("amount")+" FCFA · "+q.optString("decision","En attente"))}}
  m.optJSONArray("transmissions")?.let{ts->for(i in 0 until ts.length()){val t=ts.getJSONObject(i);Text(t.optString("kind")+" · "+t.optString("state"))}}
  if(st=="accepted"){Text("Messagerie de mission")
  m.optJSONArray("messages")?.let{ms->for(i in 0 until ms.length()){val msg=ms.getJSONObject(i);Text(msg.optString("body")+" · "+msg.optString("author_role"));if(msg.optString("author_role")=="landlord"&&!msg.optBoolean("read"))TextButton(enabled=!busy,onClick={run{send("message_read",JSONObject().put("message_id",msg.getString("id")))}}){Text("Marquer comme lu")}}}
  OutlinedTextField(value=chat,onValueChange={chat=it.take(2000)},label={Text("Message")});Button(enabled=!busy&&chat.trim().isNotBlank(),onClick={run{send("message",JSONObject().put("body",chat.trim()));chat=""}}){Text("Envoyer")}
  Text("Devis détaillé / avenant");OutlinedTextField(value=diagnosis,onValueChange={diagnosis=it},label={Text("Diagnostic")});OutlinedTextField(value=works,onValueChange={works=it},label={Text("Travaux")});OutlinedTextField(value=duration,onValueChange={duration=it},label={Text("Délai")});OutlinedTextField(value=warranty,onValueChange={warranty=it},label={Text("Garantie")});OutlinedTextField(value=valid,onValueChange={valid=it},label={Text("Validité (ISO avec fuseau horaire)")})
  listOf("labor" to "Main-d’œuvre","parts" to "Pièces","consumables" to "Consommables","travel" to "Déplacement").forEach{(k,t)->TextButton(onClick={category=k}){Text(t+(if(category==k)" ✓" else ""))}}
  OutlinedTextField(value=label,onValueChange={label=it.take(160)},label={Text("Désignation")});OutlinedTextField(value=quantity,onValueChange={quantity=it},label={Text("Quantité")});OutlinedTextField(value=price,onValueChange={price=it},label={Text("Prix unitaire (FCFA)")});TextButton(enabled=label.isNotBlank()&&(quantity.toLongOrNull()?:0) in 1L..999999L&&(price.toLongOrNull()?:-1) in 0L..1000000000L&&lines.size<100,onClick={lines=lines+JSONObject().put("category",category).put("label",label).put("quantity",quantity.toLong()).put("unit_price",price.toLong());label="";quantity="";price=""}){Text("Ajouter la ligne")}
  lines.forEachIndexed{i,l->Text(l.optString("label")+" · "+l.optString("quantity")+" × "+l.optString("unit_price"));TextButton(onClick={lines=lines.filterIndexed{j,_->i!=j}}){Text("Retirer la ligne")}}
  Button(enabled=!busy&&lines.isNotEmpty()&&diagnosis.trim().length>=3&&works.trim().length>=3&&duration.isNotBlank()&&valid.isNotBlank(),onClick={run{send("quote",JSONObject().put("valid_until",valid).put("detail",JSONObject().put("diagnosis",diagnosis).put("scope",works).put("duration",duration).put("warranty",warranty).put("lines",JSONArray(lines))));lines=emptyList()}}){Text("Transmettre le devis")}}
  };if(message.isNotBlank())Text(message)
 }
}
