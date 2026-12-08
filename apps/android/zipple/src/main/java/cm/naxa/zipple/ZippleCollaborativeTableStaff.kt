package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

@Composable internal fun ZippleCollaborativeTableStaff(api:ZippleBusiness,session:Session,site:String,tableSession:String,en:Boolean,enabled:Boolean){
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 val scope=rememberCoroutineScope()
 var expanded by remember{mutableStateOf(false)}
 var active by remember{mutableStateOf(false)}
 var consent by remember{mutableStateOf(false)}
 var present by remember{mutableStateOf(false)}
 var challenge by remember{mutableStateOf("")}
 var busy by remember{mutableStateOf(false)}
 var status by remember{mutableStateOf("")}
 var reason by remember{mutableStateOf("")}
 var replace by remember{mutableStateOf(false)}
 var pendingRecovery by remember{mutableStateOf<JSONObject?>(null)}
 val canRecover=session.role in setOf("promoteur","manager")
 val valid=challenge.trim().matches(Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"))
 fun submit(approve:Boolean){
  if(!enabled||busy||pendingRecovery!=null||(!approve&&!consent)||(approve&&(!active||!present||!valid)))return
  busy=true;status=""
  scope.launch{
   try{
    val payload=JSONObject().put("table_session_id",tableSession)
    if(approve)payload.put("challenge",challenge.trim())
    require(api.call(session,site,if(approve)"collaboration_approve" else "collaboration_activate",payload)==true)
    if(approve){challenge="";present=false;status="approved"}else{active=true;consent=false;status="active"}
   }catch(c:CancellationException){throw c}catch(_:Exception){status="unconfirmed"}finally{busy=false}
  }
 }
 fun recover(){
  if(!enabled||busy||!active||!canRecover||(pendingRecovery==null&&(!valid||!present||!replace||reason.trim().length<5)))return
  val body=pendingRecovery?:JSONObject().put("table_session_id",tableSession).put("challenge",challenge.trim()).put("request_id",UUID.randomUUID().toString()).put("reason",reason.trim()).also{pendingRecovery=it}
  busy=true;status=""
  scope.launch{
   try{
    require(api.call(session,site,"collaboration_approve",JSONObject().put("table_session_id",tableSession).put("challenge",body.getString("challenge")))==true)
    require(api.call(session,site,"collaboration_recover",body)==true)
    pendingRecovery=null;challenge="";present=false;reason="";replace=false;status="recovered"
   }catch(c:CancellationException){throw c}catch(_:Exception){status="recovery_uncertain"}finally{busy=false}
  }
 }
 OutlinedButton(enabled=!busy,onClick={expanded=!expanded}){Text(t("Service collaboratif","Collaborative service"))}
 if(expanded){
  Column(Modifier.fillMaxWidth().padding(8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   if(!active){
    Text(t("Avant la première commande, avec l’accord des clients.","Before the first order, with guests’ agreement."))
    Row{Checkbox(checked=consent,onCheckedChange={consent=it},enabled=enabled&&!busy);Text(t("Les clients souhaitent commander ensemble.","Guests want collaborative ordering."))}
    Button(enabled=enabled&&!busy&&consent,onClick={submit(false)}){Text(t("Activer ou retrouver la session","Activate or resume session"))}
   }else{
    OutlinedTextField(challenge,{challenge=it.take(36);present=false;status=""},label={Text(t("Code présenté par le client","Code shown by guest"))},enabled=enabled&&!busy&&pendingRecovery==null,modifier=Modifier.fillMaxWidth())
    Row{Checkbox(checked=present,onCheckedChange={present=it},enabled=enabled&&!busy&&pendingRecovery==null);Text(t("Je confirme sa présence à cette table.","I confirm the guest is at this table."))}
    Button(enabled=enabled&&!busy&&pendingRecovery==null&&present&&valid,onClick={submit(true)}){Text(t("Valider le participant","Approve participant"))}
    if(canRecover){
     Text(t("Remplacer l’organisateur M3","Replace M3 organizer"),style=MaterialTheme.typography.titleMedium)
     Text(t("Avant toute commande uniquement. L’ancien accès sera invalidé. Aucun reçu ne sera transféré.","Before any order only. Previous access will be invalidated. No receipt will be transferred."))
     OutlinedTextField(reason,{reason=it.take(500)},label={Text(t("Motif","Reason"))},enabled=enabled&&!busy&&pendingRecovery==null)
     Row{Checkbox(checked=replace,onCheckedChange={replace=it},enabled=enabled&&!busy&&pendingRecovery==null);Text(t("Je confirme l’accord du groupe.","I confirm the group agrees."))}
     Button(enabled=enabled&&!busy&&(pendingRecovery!=null||(valid&&present&&replace&&reason.trim().length>=5)),onClick={recover()}){Text(if(pendingRecovery!=null)t("Réessayer la même demande","Retry same request")else t("Confirmer le remplacement","Confirm replacement"))}
    }
   }
   if(status.isNotEmpty())Text(when(status){"active"->t("Session collaborative confirmée.","Collaborative session confirmed.");"recovered"->t("Nouvel organisateur confirmé. Ancien accès invalidé.","New organizer confirmed. Previous access invalidated.");"recovery_uncertain"->t("Remplacement non confirmé. Réessayez la même demande ou sollicitez une revue.","Replacement unconfirmed. Retry the same request or request review.");"approved"->t("Participant validé. Il peut actualiser sa page.","Guest approved. They can refresh their page.");else->t("Opération non confirmée. Vérifiez puis réessayez.","Operation unconfirmed. Check and retry.")})
  }
 }
}
