package cm.naxa.kiosko
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import java.util.UUID

@Composable fun NativeSupportConversation(scope:TreasuryScope,gateway:NativeTreasuryGateway,ticket:String,ticketStatus:String,disabled:Boolean=false){
 var thread by remember(scope,ticket){mutableStateOf<NativeSupportThread?>(null)}
 var body by remember(scope,ticket){mutableStateOf("")};var name by remember(scope,ticket){mutableStateOf("")};var attachment by remember(scope,ticket){mutableStateOf("")}
 var pending by remember(scope,ticket){mutableStateOf<NativeSupportMessage?>(null)};var preview by remember(scope,ticket){mutableStateOf<NativeSupportAttachment?>(null)}
 var busy by remember(scope,ticket){mutableStateOf(false)};var message by remember(scope,ticket){mutableStateOf("")};val coroutine=rememberCoroutineScope()
 fun run(action:suspend ()->Unit){if(busy||disabled)return;busy=true;message="";coroutine.launch{try{action()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){thread=null;preview=null;message=if(pending!=null)"Réponse non confirmée. Reprendre le même message." else "Conversation indisponible."}finally{busy=false}}}
 val canSend=ticketStatus in listOf("open","in_progress","waiting_user");val locked=busy||disabled||pending!=null
 Text("Conversation",style=MaterialTheme.typography.titleMedium)
 OutlinedButton(enabled=!busy&&!disabled,onClick={run{thread=gateway.supportMessages(scope,ticket)}}){Text("Actualiser la conversation")}
 thread?.let{t->if(t.truncated)Text("50 derniers messages.");if(t.rows.isEmpty())Text("Aucun message.");t.rows.forEach{r->Text((if(r.sender=="agent")"Assistance" else "Demandeur")+" : "+r.body);if(r.name.isNotEmpty())OutlinedButton(enabled=!busy&&!disabled,onClick={run{preview=null;preview=gateway.supportAttachment(scope,ticket,r.event)}}){Text("Lire "+r.name)}}}
 preview?.let{p->Text(p.name);Text(p.content);OutlinedButton(onClick={preview=null}){Text("Fermer l’aperçu")}}
 if(canSend){OutlinedTextField(value=body,onValueChange={body=it.take(2000)},enabled=!locked,label={Text("Message")},modifier=Modifier.fillMaxWidth());OutlinedTextField(value=name,onValueChange={name=it.take(64)},enabled=!locked,label={Text("Nom du fichier texte .txt (facultatif)")},modifier=Modifier.fillMaxWidth());OutlinedTextField(value=attachment,onValueChange={attachment=it.take(4096)},enabled=!locked,label={Text("Contenu de la pièce jointe texte (4 Ko max)")},modifier=Modifier.fillMaxWidth())}
 Text("Aucun PIN, OTP, mot de passe, SMS brut ni donnée confidentielle.")
 if(canSend||pending!=null)Button(enabled=!busy&&!disabled&&(pending!=null||body.isNotBlank()),onClick={run{val c=pending?:NativeSupportMessage(ticket,UUID.randomUUID().toString(),body.trim(),name.trim(),attachment);require(NativeSupportMessagePolicy.valid(c));pending=c;gateway.sendSupportMessage(scope,c);pending=null;body="";name="";attachment="";message="Message enregistré.";thread=gateway.supportMessages(scope,ticket)}}){Text(if(pending!=null)"Reprendre le même message" else "Envoyer le message")}
 Text(message)
}
@Composable fun NativeSupportAgentScreen(scope:TreasuryScope,gateway:NativeTreasuryGateway,onBack:()->Unit){
 var rows by remember(scope){mutableStateOf<List<NativeSupportTicket>>(emptyList())};var ticket by remember(scope){mutableStateOf("")};var to by remember(scope){mutableStateOf("")};var reason by remember(scope){mutableStateOf("")}
 var pending by remember(scope){mutableStateOf<NativeSupportDecision?>(null)};var busy by remember(scope){mutableStateOf(false)};var message by remember(scope){mutableStateOf("")};val coroutine=rememberCoroutineScope()
 val current=rows.find{it.id==ticket}
 fun run(action:suspend ()->Unit){if(busy)return;busy=true;message="";coroutine.launch{try{action()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){rows=emptyList();message=if(pending!=null)"Décision non confirmée. Reprendre." else "Accès ou données indisponibles."}finally{busy=false}}}
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Text("Console d’assistance",style=MaterialTheme.typography.headlineSmall);Text("Aucun accès aux finances, à l’écran ou au microphone.")
  Button(enabled=!busy&&pending==null,onClick=onBack){Text("Retour")};Button(enabled=!busy,onClick={run{rows=gateway.supportAgentQueue(scope)}}){Text("Actualiser les tickets")}
  rows.forEach{r->OutlinedButton(enabled=!busy&&pending==null,onClick={ticket=r.id;to="";reason=""}){Text(r.subject+" · "+NativeSupportPolicy.label(r.status))}}
  current?.let{r->Text(r.description);key(r.id){NativeSupportConversation(scope,gateway,r.id,r.status,busy||pending!=null)};listOf("in_progress","waiting_user","resolved").filter{NativeSupportPolicy.permitted(r.status,it)}.forEach{x->FilterChip(selected=to==x,enabled=!busy&&pending==null,onClick={to=x},label={Text(NativeSupportPolicy.label(x))})};OutlinedTextField(value=reason,onValueChange={reason=it.take(500)},enabled=!busy&&pending==null,label={Text("Motif de la décision")})}
  Button(enabled=!busy&&(pending!=null||current!=null&&to.isNotEmpty()&&reason.trim().length>=3),onClick={run{val c=pending?:NativeSupportDecision(UUID.randomUUID().toString(),ticket,current?.status?:error("NO_TICKET"),to,reason.trim());pending=c;gateway.supportDecision(scope,c);pending=null;reason="";to="";message="Décision enregistrée";rows=gateway.supportAgentQueue(scope)}}){Text(if(pending!=null)"Reprendre la décision" else "Enregistrer la décision")};Text(message)
 }
}
