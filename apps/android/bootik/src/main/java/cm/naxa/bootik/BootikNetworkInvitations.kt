package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

private val familyLabels=mapOf("beverages" to "Boissons","dry_food" to "Épicerie sèche","gas_cylinders" to "Bouteilles de gaz","seafood" to "Produits de la mer","meat_and_poultry" to "Viandes et volailles","fresh_food" to "Produits frais","hygiene_cleaning" to "Hygiène et entretien","beauty_personal_care" to "Beauté et soins","agricultural_inputs" to "Intrants agricoles")
private val inviteStates=mapOf("issued" to "À partager","claimed" to "En attente de validation","accepted" to "Partenariat actif","declined" to "Refusée ou annulée","expired" to "Expirée")
@Composable internal fun BootikNetworkInvitations(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();var list by remember{mutableStateOf<JSONObject?>(null)};var family by remember{mutableStateOf("")};var code by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 suspend fun call(p:JSONObject)=api.operation(session,site,"network-invitation",p.put("activity_id",activity))
 fun run(p:JSONObject){if(busy)return;busy=true;message="";scope.launch{try{val kind=p.getString("kind");val r=call(p);if(kind=="list")list=r else{val state=inviteStates[r.getString("state")]?:error("État non reconnu");require(r.has("id"));if(kind=="issue")pending=null;if(kind=="claim")code="";message="$state.";try{list=call(JSONObject().put("kind","list"))}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){list=null;message="$state. Actualisez les invitations."}}}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){message="Opération non confirmée. Vérifiez le code, la connexion et vos droits."}finally{busy=false}}}
 Text("Développer mon réseau",style=MaterialTheme.typography.titleMedium)
 Text("Partagez une invitation. La relation devient active après la demande du partenaire et votre validation.")
 Button(enabled=!busy,onClick={run(JSONObject().put("kind","list"))}){Text("Actualiser les invitations")}
 list?.let{n->val f=n.getJSONArray("families");val available=(0 until f.length()).map{f.getString(it)}
  Text("Famille de produits");available.forEach{x->Row{RadioButton(family==x,{family=x},enabled=!busy);Text(familyLabels[x]?:x)}}
  Button(enabled=!busy&&family in available,onClick={if(pending?.first!=family)pending=family to UUID.randomUUID().toString();run(JSONObject().put("kind","issue").put("family",family).put("request_id",pending!!.second))}){Text("Créer une invitation (72 h)")}
  val rows=n.getJSONArray("items");for(i in 0 until rows.length()){val x=rows.getJSONObject(i);val id=x.getString("id");val state=x.getString("state");Card(Modifier.fillMaxWidth()){Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(familyLabels[x.getString("family")]?:x.getString("family"),style=MaterialTheme.typography.titleSmall);Text(inviteStates[state]?:"État inconnu");Text(if(x.isNull("partner_name"))"Partenaire non identifié" else x.getString("partner_name"))
   if(!x.isNull("code"))SelectionContainer{Text("Code à partager : "+x.getString("code"))}
   if(x.getString("direction")=="issued_by_me"&&state=="claimed")Button(enabled=!busy,onClick={run(JSONObject().put("kind","approve").put("invitation_id",id))}){Text("Valider le partenariat")}
   if(state in listOf("issued","claimed"))OutlinedButton(enabled=!busy,onClick={run(JSONObject().put("kind","decline").put("invitation_id",id))}){Text("Refuser / annuler")}
   Text("Expiration : "+x.getString("expires_at"),style=MaterialTheme.typography.bodySmall)
  }}}
  if(n.optBoolean("truncated"))Text("100 premières invitations")
 }
 OutlinedTextField(code,{code=it.trim().take(36)},label={Text("Code reçu d’un partenaire")},enabled=!busy,singleLine=true)
 Button(enabled=!busy&&code.matches(Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")),onClick={run(JSONObject().put("kind","claim").put("code",code))}){Text("Demander à rejoindre le réseau")}
 Text(message);Text("Connexion requise. Aucune commande ni donnée de stock partagée.",style=MaterialTheme.typography.bodySmall)
}
