package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID
@Composable fun BootikLoyaltyPanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();val manager=session.role=="promoteur";var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var page by remember{mutableStateOf("program")}
 var threshold by remember{mutableStateOf("")};var points by remember{mutableStateOf("")};var reward by remember{mutableStateOf("")};var expiry by remember{mutableStateOf("")};var version by remember{mutableStateOf("")};var terms by remember{mutableStateOf("")};var enabled by remember{mutableStateOf(false)}
 var client by remember{mutableStateOf("")};var consent by remember{mutableStateOf("")};var code by remember{mutableStateOf("")};var purchase by remember{mutableStateOf("")};var awardKind by remember{mutableStateOf("purchase")};var award by remember{mutableStateOf("")};var usePoints by remember{mutableStateOf("")};var ref by remember{mutableStateOf("")};val pending=remember{mutableMapOf<String,Pair<String,String>>()}
 fun rows(a:JSONArray?)=if(a==null)emptyList()else(0 until a.length()).map{a.getJSONObject(it)}
 fun number(s:String)=s.matches(Regex("[0-9]{1,15}"))&&s.toLongOrNull()!=null
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p.put("activity_id",activity))
 suspend fun load(){data=call("loyalty-state")}
 fun run(block:suspend()->Unit){if(busy)return;busy=true;msg="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){msg="Opération non confirmée. Vérifiez l’éligibilité et les droits."}finally{busy=false}}}
 suspend fun save(p:JSONObject){val k=p.getString("kind");val fp=p.toString();val old=pending[k];val id=if(old?.first==fp)old.second else UUID.randomUUID().toString().also{pending[k]=fp to it};check(call("loyalty-action",p.put("request_id",id)).getString("event_id")==id);pending.remove(k);msg="Opération fidélité confirmée.";try{load()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){data=null;msg="Opération confirmée. Rechargez la fidélité."}}
 val rule=data?.optJSONObject("rule")
 Text("Fidélité et parrainage clients",style=MaterialTheme.typography.titleMedium)
 Button(enabled=!busy,onClick={run{load()}}){Text("Charger la fidélité")}
 listOf("program" to "Programme","members" to "Adhérents et parrainage","points" to "Points et récompenses").forEach{(k,l)->Row{RadioButton(page==k,{page=k},enabled=!busy);Text(l)}}
 if(page=="program"){
  rule?.let{Text("Programme "+(if(it.getBoolean("enabled"))"Actif" else "Suspendu")+" · "+it.getString("points_per_threshold")+" points par "+it.getString("threshold_fcfa")+" FCFA · Parrainage "+it.getString("referral_points")+" points")}
  if(manager){
   OutlinedTextField(threshold,{threshold=it},label={Text("Seuil d’achat FCFA")},enabled=!busy);OutlinedTextField(points,{points=it},label={Text("Points par seuil")},enabled=!busy);OutlinedTextField(reward,{reward=it},label={Text("Points parrain")},enabled=!busy);OutlinedTextField(expiry,{expiry=it},label={Text("Durée des points (jours)")},enabled=!busy);OutlinedTextField(version,{if(it.length<=80)version=it},label={Text("Version des conditions")},enabled=!busy);OutlinedTextField(terms,{if(it.length<=2000)terms=it},label={Text("Conditions du programme")},enabled=!busy);Row{Checkbox(enabled,{enabled=it});Text("Activer le programme")}
   Button(enabled=!busy&&listOf(threshold,points,reward,expiry).all{number(it)}&&version.isNotBlank()&&terms.trim().length>=30,onClick={run{save(JSONObject().put("kind","rule").put("enabled",enabled).put("threshold_fcfa",threshold.toLong()).put("points_per_threshold",points.toLong()).put("referral_points",reward.toLong()).put("expiry_days",expiry.toLong()).put("terms_version",version.trim()).put("terms_text",terms.trim()))}}){Text("Enregistrer le programme")}
  }
 }
 if(page=="members"){
  rows(data?.optJSONArray("customers")).forEach{x->Row{RadioButton(client==x.getString("id"),{client=x.getString("id")},enabled=!busy&&manager);Text(x.getString("display_name")+" · "+x.getString("points_balance")+" points"+(if(x.isNull("referral_code"))"" else " · Code "+x.getString("referral_code")))}}
  if(manager&&rule?.optBoolean("enabled")==true){Text("Conditions "+rule.getString("terms_version")+" : "+rule.getString("terms_text"));OutlinedTextField(consent,{consent=it},label={Text("Référence de l’accord client")},enabled=!busy);OutlinedTextField(code,{code=it},label={Text("Code parrain facultatif")},enabled=!busy);Button(enabled=!busy&&client.isNotBlank()&&consent.trim().length>=3,onClick={run{save(JSONObject().put("kind","enroll").put("customer_id",client).put("terms_version",rule.getString("terms_version")).put("consent_reference",consent.trim()).put("referral_code",code.trim()))}}){Text("Inscrire le client")}}
 }
 if(page=="points"){
  if(manager){Text("Achat éligible");rows(data?.optJSONArray("purchases")).forEach{x->Row{RadioButton(purchase==x.getString("id"),{purchase=x.getString("id")},enabled=!busy);Text(x.optString("number")+" · "+x.getString("display_name")+" · "+x.getString("total_fcfa")+" FCFA")}};listOf("purchase" to "Achat","referral" to "Parrainage premier achat").forEach{(k,l)->Row{RadioButton(awardKind==k,{awardKind=k},enabled=!busy);Text(l)}};Button(enabled=!busy&&purchase.isNotBlank(),onClick={run{save(JSONObject().put("kind","award").put("checkout_id",purchase).put("award_kind",awardKind))}}){Text("Attribuer les points éligibles")}}
  rows(data?.optJSONArray("awards")).forEach{x->Row{RadioButton(award==x.getString("award_id"),{award=x.getString("award_id")},enabled=!busy&&manager&&x.getString("available_points")!="0");Text(x.getString("display_name")+" · Initial "+x.getString("original_points")+" · Ajusté "+x.getString("adjusted_points")+" · Utilisé "+x.getString("redeemed_points")+" · Disponible "+x.getString("available_points")+" · À compenser "+x.getString("overused_points")+" · Expiration "+x.getString("expires_at"))}}
  if(manager){OutlinedTextField(usePoints,{usePoints=it},label={Text("Points utilisés")},enabled=!busy);OutlinedTextField(ref,{ref=it},label={Text("Référence récompense remise")},enabled=!busy);Button(enabled=!busy&&award.isNotBlank()&&number(usePoints)&&(usePoints.toLongOrNull()?:0)>0&&ref.trim().length>=3,onClick={run{save(JSONObject().put("kind","redeem").put("award_id",award).put("points",usePoints.toLong()).put("reference",ref.trim()))}}){Text("Enregistrer l’utilisation des points")}}
 }
 Text("Points sans valeur monétaire automatique. Achats espèces uniquement, retours déduits, aucune remise automatique.");Text(msg)
}
