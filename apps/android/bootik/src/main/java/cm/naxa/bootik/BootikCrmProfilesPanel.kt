package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID
@Composable fun BootikCrmProfilesPanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();var items by remember{mutableStateOf<List<JSONObject>>(emptyList())};var customer by remember{mutableStateOf("")};var segment by remember{mutableStateOf("new")};var consent by remember{mutableStateOf("unknown")};var channel by remember{mutableStateOf("none")};var note by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")};var filter by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 var purchases by remember{mutableStateOf<JSONObject?>(null)}
 val segments=listOf("new" to "Nouveau","active" to "Actif","loyal" to "Fidèle","inactive" to "Inactif","at_risk" to "À risque","professional" to "Professionnel")
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p.put("activity_id",activity))
 suspend fun load(){val a=call("crm-profiles").getJSONArray("items");items=(0 until a.length()).map{a.getJSONObject(it)}}
 fun run(block:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Opération non confirmée."}finally{busy=false}}}
 Text("Segmentation et consentements clients",style=MaterialTheme.typography.titleMedium)
 Button(enabled=!busy,onClick={run{load()}}){Text("Charger les dossiers CRM")}
 (listOf("" to "Tous")+segments).forEach{(k,l)->Row{RadioButton(filter==k,{filter=k},enabled=!busy);Text(l)}}
 items.filter{filter.isBlank()||it.getString("segment")==filter}.forEach{x->Row{RadioButton(customer==x.getString("id"),{customer=x.getString("id");purchases=null;segment=x.getString("segment");consent=x.getString("consent");channel=x.getString("channel");note=x.getString("note");reason=""},enabled=!busy);Text(x.getString("display_name")+" · "+(segments.firstOrNull{it.first==x.getString("segment")}?.second?:"Nouveau")+" · "+(mapOf("granted" to "Accord déclaré","withdrawn" to "Retiré","unknown" to "Non renseigné")[x.getString("consent")]?:"Non renseigné"))}}
 Text("Segment client");segments.forEach{(k,l)->Row{RadioButton(segment==k,{segment=k},enabled=!busy);Text(l)}}
 Text("Consentement");listOf("unknown" to "Non renseigné","granted" to "Accord déclaré","withdrawn" to "Retiré").forEach{(k,l)->Row{RadioButton(consent==k,{consent=k;if(k!="granted")channel="none"},enabled=!busy);Text(l)}}
 Text("Canal autorisé");listOf("none" to "Aucun","whatsapp" to "WhatsApp","phone" to "Téléphone","email" to "Email").forEach{(k,l)->Row{RadioButton(channel==k,{channel=k},enabled=!busy&&consent=="granted");Text(l)}}
 OutlinedTextField(note,{if(it.length<=500)note=it},label={Text("Note interne CRM")},enabled=!busy)
 OutlinedTextField(reason,{if(it.length<=500)reason=it},label={Text("Motif et référence du consentement")},enabled=!busy)
 Button(enabled=!busy&&customer.isNotBlank()&&reason.trim().length>=3,onClick={run{
  val p=JSONObject().put("customer_id",customer).put("segment",segment).put("consent",consent).put("channel",if(consent=="granted")channel else "none").put("note",note).put("reason",reason.trim());val fp=p.toString();if(pending?.first!=fp)pending=fp to UUID.randomUUID().toString();val id=pending!!.second;check(call("crm-profile-save",p.put("request_id",id)).getString("event_id")==id);pending=null;message="Dossier CRM confirmé.";reason="";try{load()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){items=emptyList();message="Dossier confirmé. Rechargez les clients."}
 }}){Text("Enregistrer le dossier CRM")}
 Button(enabled=!busy&&customer.isNotBlank(),onClick={run{purchases=call("crm-purchases",JSONObject().put("customer_id",customer))}}){Text("Charger les achats du client")}
 purchases?.let{v->Text(v.getString("purchase_count")+" achats enregistrés · "+v.getString("total_fcfa")+" FCFA · panier moyen "+(if(v.isNull("average_basket_fcfa"))"—" else v.getString("average_basket_fcfa"))+" FCFA");Text("Espèces "+v.getString("cash_fcfa")+" · autres moyens déclarés "+v.getString("noncash_declared_fcfa")+" · crédit initial "+v.getString("original_credit_fcfa")+" FCFA");val ls=v.getJSONArray("items");(0 until ls.length()).forEach{val x=ls.getJSONObject(it);Text(x.optString("number")+" · "+x.getString("created_at")+" · "+x.getString("total_fcfa")+" FCFA")};Text("Achats du site, hors retours non raccordés. Aucun point automatique.")}
 Text("500 clients maximum. Aucun message envoyé. Modifications historisées.");Text(message)
}
