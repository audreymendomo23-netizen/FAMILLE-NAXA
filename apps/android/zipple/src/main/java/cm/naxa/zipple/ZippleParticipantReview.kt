package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun ZippleParticipantReview(api:ZippleBusiness,session:Session,site:String,tableSession:String,en:Boolean,enabled:Boolean){
 val t:(String,String)->String={a,b->if(en)b else a}
 val scope=rememberCoroutineScope()
 var expanded by remember{mutableStateOf(false)};var data by remember{mutableStateOf<JSONObject?>(null)}
 var guest by remember{mutableStateOf("")};var presented by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")};var attested by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var notice by remember{mutableStateOf("")};var generation by remember{mutableIntStateOf(0)}
 LaunchedEffect(enabled,tableSession){if(!enabled){generation++;data=null;guest="";reason="";attested=false;busy=false;notice=""}}
 fun run(revoke:Boolean=false){
  if(!enabled||busy||revoke&&(guest.isBlank()||!presented.trim().equals(guest,true)||!attested||reason.trim().length<5))return
  busy=true;notice="";val g=++generation
  scope.launch{
   try{
    if(revoke){require(api.call(session,site,"collaboration_revoke",JSONObject().put("table_session_id",tableSession).put("guest_id",guest).put("reason",reason.trim()))==true);if(g!=generation)return@launch;guest="";reason="";attested=false;notice="revoked"}
    val v=api.call(session,site,"collaboration_participants",JSONObject().put("table_session_id",tableSession)) as? JSONObject?:error("UNCONFIRMED");require(v.has("participants"));if(g==generation)data=v
   }catch(c:CancellationException){throw c}catch(_:Exception){if(g==generation){data=null;notice="unknown"}}finally{if(g==generation)busy=false}
  }
 }
 OutlinedButton(onClick={expanded=!expanded}){Text(t("Contrôler les accès des participants","Manage participant access"))}
 if(expanded){
  Text(t("Identifiez le bon participant. Les commandes et reçus personnels restent inchangés. Avant toute commande, utilisez le remplacement pour l’organisateur.","Identify the correct participant. Personal orders and receipts remain unchanged. Before orders, use the organizer replacement."))
  OutlinedButton(enabled=enabled&&!busy,onClick={run()}){Text(t("Consulter les participants","View participants"))}
  val rows=data?.rows("participants").orEmpty()
  rows.forEach{p->
   val expired=runCatching{java.time.OffsetDateTime.parse(p.optString("expires_at")).toInstant()<=java.time.Instant.now()}.getOrDefault(true)
   val revoked=!p.isNull("revoked_at")
   Text((if(p.optBoolean("organizer"))t("Organisateur","Organizer")else t("Participant","Participant"))+" · "+p.optLong("order_count")+" "+t("commandes","orders")+" · "+if(revoked)t("Accès retiré","Revoked")else if(expired)t("Accès expiré","Expired")else t("Accès actif","Active"))
   Text(p.optString("guest_id"))
   if(!revoked&&!expired)OutlinedButton(enabled=enabled&&!busy,onClick={guest=p.optString("guest_id");presented="";reason="";attested=false}){Text(t("Sélectionner","Select"))}
  }
  if(guest.isNotBlank()&&rows.any{it.optString("guest_id")==guest&&it.isNull("revoked_at")}){
   Text(t("Participant sélectionné : ","Selected participant: ")+guest)
   OutlinedTextField(presented,{presented=it.take(36);attested=false},enabled=enabled&&!busy,label={Text(t("Référence présentée par le participant","Reference shown by participant"))})
   OutlinedTextField(reason,{reason=it.take(500)},enabled=enabled&&!busy,label={Text(t("Motif du retrait","Reason for revocation"))})
   Row{Checkbox(checked=attested,onCheckedChange={attested=it},enabled=enabled&&!busy);Text(t("Je confirme avoir identifié ce participant.","I confirm I identified this participant."))}
   Button(enabled=enabled&&!busy&&presented.trim().equals(guest,true)&&attested&&reason.trim().length>=5,onClick={run(true)}){Text(t("Retirer son accès collaboratif","Revoke collaborative access"))}
  }
  if(notice.isNotBlank())Text(if(notice=="revoked")t("Accès collaboratif retiré.","Collaborative access revoked.")else t("Opération non confirmée. Vérifiez la table et le participant.","Operation unconfirmed. Check table and participant."))
 }
}
