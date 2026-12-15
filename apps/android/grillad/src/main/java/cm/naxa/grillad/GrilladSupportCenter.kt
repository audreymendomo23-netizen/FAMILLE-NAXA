package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID
@Composable internal fun GrilladSupportCenter(enabled:Boolean,locale:String,onLocale:(String)->Unit,request:suspend(JSONObject)->Any){
 fun tr(k:String)=grilladLabel(k,locale)
 val labels=when(locale){"en"->listOf("Language","Help","Create ticket","Submit request");"ff-CM"->listOf("Ɗemngal","Ballal","Sos kayit","Neldu ɗaɓɓitannde");else->listOf("Langue","Aide","Créer un ticket","Envoyer la demande")}
 val scope=rememberCoroutineScope();var subject by remember{mutableStateOf("")};var description by remember{mutableStateOf("")};var id by remember{mutableStateOf(UUID.randomUUID().toString())};var uncertain by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var tickets by remember{mutableStateOf<List<JSONObject>>(emptyList())};var selected by remember{mutableStateOf("")};var loaded by remember{mutableStateOf(false)}
 GrilladSectionTitle(labels[0],compact=true);Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){listOf("fr" to "FR","en" to "EN","ff-CM" to "Fufulɓe").forEach{(l,n)->FilterChip(selected=locale==l,onClick={onLocale(l)},label={Text(n)})}}

 GrilladSectionTitle("FAQ · "+labels[1],compact=true)
 val faq=listOf(
  "Comment enregistrer un règlement ?" to "Déclarez le montant réellement reçu en espèces, MTN MoMo ou Orange Money. GRILLAD ne prélève pas les fonds du client.",
  "Que faire sans Internet ?" to "Conservez le lot chiffré. Réessayez la même demande après reconnexion, sans doubler les ventes.",
  "Comment renouveler ?" to "Le promoteur ouvre Abonnement et suit les instructions de paiement externe. Attendez la validation centrale.",
  "Comment protéger mon compte ?" to "Ne transmettez jamais votre code PIN, OTP ou mot de passe à un agent."
 )
 var activeFaq by remember{mutableIntStateOf(-1)}
 faq.forEachIndexed{i,(question,answer)->GrilladActionPanel(tr(question),activeFaq==i,{activeFaq=if(activeFaq==i)-1 else i}){Text(tr(answer),style=MaterialTheme.typography.bodyMedium)}}
 GrilladSectionTitle(labels[2],compact=true);GrilladInfoCard(labels[2],tr("Discutez avec notre assistance. Les appels dépendent de la connexion et de la disponibilité d’un conseiller."),Modifier.fillMaxWidth())
 OutlinedTextField(subject,{if(it.length<=120)subject=it},label={Text(tr("Sujet assistance"))},enabled=enabled&&!busy&&!uncertain,modifier=Modifier.fillMaxWidth())
 OutlinedTextField(description,{if(it.length<=2000)description=it},label={Text(tr("Description assistance"))},enabled=enabled&&!busy&&!uncertain,modifier=Modifier.fillMaxWidth(),minLines=3,supportingText={Text("${description.length}/2000")})
 Button({busy=true;uncertain=true;scope.launch{try{val x=request(obj("action" to "support_open","event" to id,"subject" to subject.trim(),"description" to description.trim())) as JSONObject;message=tr("Dossier enregistré")+" : "+x.optString("id");subject="";description="";id=UUID.randomUUID().toString();uncertain=false}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Confirmation non obtenue. Réessayez la même demande."}finally{busy=false}}},enabled=enabled&&!busy&&subject.trim().length>=3&&description.trim().length>=10,modifier=Modifier.fillMaxWidth().heightIn(min=56.dp)){Text(if(uncertain)tr("Réessayer la même demande") else labels[3])}
 OutlinedButton({busy=true;scope.launch{try{tickets=rows(request(obj("action" to "support_list")) as org.json.JSONArray);loaded=true}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Assistance indisponible."}finally{busy=false}}},enabled=enabled&&!busy){Text(tr("Mes dossiers / Actualiser"))}
 if(loaded&&tickets.isEmpty())GrilladInfoCard(tr("Mes dossiers / Actualiser"),tr("Aucun dossier disponible."),Modifier.fillMaxWidth());tickets.forEach{t->key(t.optString("id")){GrilladRecord{GrilladSecondaryRow("Assistance",t.optString("subject"),tr(t.optString("status")));OutlinedButton({selected=t.optString("id")},enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(tr("Conversation"))}}}};if(selected.isNotBlank())key(selected){GrilladSupportThread(selected,enabled,request,locale)};if(message.isNotBlank())GrilladStatusBanner(tr(message),warning=uncertain||message=="Assistance indisponible.")
}
