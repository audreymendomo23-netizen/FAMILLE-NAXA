package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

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
 val valid=challenge.trim().matches(Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"))
 fun submit(approve:Boolean){
  if(!enabled||busy||(!approve&&!consent)||(approve&&(!active||!present||!valid)))return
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
 OutlinedButton(enabled=!busy,onClick={expanded=!expanded}){Text(t("Service collaboratif","Collaborative service"))}
 if(expanded){
  Column(Modifier.fillMaxWidth().padding(8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   if(!active){
    Text(t("Avant la première commande, avec l’accord des clients.","Before the first order, with guests’ agreement."))
    Row{Checkbox(checked=consent,onCheckedChange={consent=it},enabled=enabled&&!busy);Text(t("Les clients souhaitent commander ensemble.","Guests want collaborative ordering."))}
    Button(enabled=enabled&&!busy&&consent,onClick={submit(false)}){Text(t("Activer ou retrouver la session","Activate or resume session"))}
   }else{
    OutlinedTextField(challenge,{challenge=it.take(36);present=false;status=""},label={Text(t("Code présenté par le client","Code shown by guest"))},enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth())
    Row{Checkbox(checked=present,onCheckedChange={present=it},enabled=enabled&&!busy);Text(t("Je confirme sa présence à cette table.","I confirm the guest is at this table."))}
    Button(enabled=enabled&&!busy&&present&&valid,onClick={submit(true)}){Text(t("Valider le participant","Approve participant"))}
   }
   if(status.isNotEmpty())Text(when(status){"active"->t("Session collaborative confirmée.","Collaborative session confirmed.");"approved"->t("Participant validé. Il peut actualiser sa page.","Guest approved. They can refresh their page.");else->t("Opération non confirmée. Vérifiez puis réessayez.","Operation unconfirmed. Check and retry.")})
  }
 }
}
