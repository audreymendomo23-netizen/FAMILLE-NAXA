package cm.naxa.zipple

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

private data class SupportDraft(val title:String,val detail:String,val category:String,val createKey:String=UUID.randomUUID().toString(),val forwardKey:String=UUID.randomUUID().toString(),var ticket:String?=null)
private fun confirmedId(value:Any?):String {
 val obj=value as? JSONObject?:error("UNCONFIRMED")
 require(obj.optBoolean("confirmed",false))
 val id=obj.optString("id");require(id.matches(Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")));return id
}
@Composable internal fun ZippleCentralSupportDialog(api:ZippleBusiness,session:Session,site:String,en:Boolean,online:Boolean,open:Boolean,onClose:()->Unit,onHistory:()->Unit){
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 val scope=rememberCoroutineScope()
 var title by remember{mutableStateOf("")};var detail by remember{mutableStateOf("")};var category by remember{mutableStateOf("account")}
 var consent by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)}
 var pending by remember{mutableStateOf<SupportDraft?>(null)};var status by remember{mutableStateOf("")}
 fun submit(){
  if(!online||busy||!consent||title.isBlank()||detail.isBlank())return
  val draft=pending?:SupportDraft(title.trim(),detail.trim(),category).also{pending=it}
  busy=true;status=""
  scope.launch{
   try{
    if(draft.ticket==null){
     val p=JSONObject().put("kind","ticket").put("title",draft.title).put("detail",draft.detail).put("category",draft.category).put("priority","normal").put("assignee_id",JSONObject.NULL).put("starts_at",JSONObject.NULL).put("due_at",JSONObject.NULL)
     draft.ticket=confirmedId(api.call(session,site,"workspace_write",JSONObject().put("operation","work_create").put("request_id",draft.createKey).put("payload",p)))
    }
    confirmedId(api.call(session,site,"workspace_write",JSONObject().put("operation","support_forward").put("request_id",draft.forwardKey).put("payload",JSONObject().put("work_id",draft.ticket).put("consent",true))))
    pending=null;title="";detail="";consent=false;status="queued"
   }catch(c:CancellationException){throw c}catch(_:Exception){status=if(draft.ticket==null)"create_retry" else "forward_retry"}finally{busy=false}
  }
 }
 if(open)AlertDialog(onDismissRequest={if(!busy)onClose()},title={Text(t("Assistance NAXA","NAXA support"))},text={
  Column(Modifier.heightIn(max=430.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(t("Envoyez une demande au support central. Ne partagez jamais de code confidentiel. La conversation instantanée n’est pas encore confirmée.","Send a request to central support. Never share confidential codes. Instant chat is not yet confirmed."))
   val enabled=!busy&&pending==null
   Text(t("Motif","Category"))
   listOf("account" to t("Compte","Account"),"payment" to t("Paiement","Payment"),"technical" to t("Technique","Technical"),"other" to t("Autre","Other")).forEach{(id,label)->
    Row(verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){RadioButton(selected=category==id,onClick={category=id},enabled=enabled);Text(label)}
   }
   OutlinedTextField(title,{title=it.take(160)},label={Text(t("Sujet","Subject"))},enabled=enabled,modifier=Modifier.fillMaxWidth())
   OutlinedTextField(detail,{detail=it.take(1000)},label={Text(t("Votre message","Your message"))},enabled=enabled,modifier=Modifier.fillMaxWidth(),minLines=2)
   Row(verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){Checkbox(checked=consent,onCheckedChange={consent=it},enabled=enabled);Text(t("J’autorise le transfert à NAXA.","I authorize forwarding to NAXA."))}
   if(!online)Text(t("Connexion nécessaire.","Connection required."))
   if(status.isNotEmpty())Text(when(status){"queued"->t("Demande enregistrée pour transmission. Réception NAXA non encore confirmée.","Request queued. NAXA receipt not yet confirmed.");"forward_retry"->t("Ticket créé. Réessayez la transmission sans recréer le ticket.","Ticket created. Retry forwarding without recreating it.");else->t("Création non confirmée. Réessayez la même demande.","Creation unconfirmed. Retry the same request.")})
   TextButton(enabled=!busy,onClick=onHistory){Text(t("Ouvrir mes demandes","Open my requests"))}
  }
 },confirmButton={TextButton(enabled=online&&!busy&&consent&&title.isNotBlank()&&detail.isNotBlank(),onClick={submit()}){Text(if(pending!=null)t("Réessayer","Retry")else t("Envoyer","Send"))}},dismissButton={TextButton(enabled=!busy,onClick=onClose){Text(t("Fermer","Close"))}})
}
