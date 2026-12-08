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

internal fun specialistCountMilli(value:String):Long?{
 val s=value.trim().replace(',','.')
 if(!Regex("[0-9]{1,7}([.][0-9]{1,3})?").matches(s))return null
 val p=s.split(".")
 return (p[0].toLong()*1000+(p.getOrNull(1)?:"").padEnd(3,'0').toLong()).takeIf{it<=1000000000}
}
@Composable internal fun ZippleSpecialistCounts(api:ZippleBusiness,session:Session,site:String,en:Boolean,manage:Boolean){
 val t:(String,String)->String={a,b->if(en)b else a}
 val scope=rememberCoroutineScope()
 var data by remember{mutableStateOf<JSONObject?>(null)}
 var lot by remember{mutableStateOf("")};var qty by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")}
 var selected by remember{mutableStateOf("")};var proof by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var notice by remember{mutableStateOf("")}
 var retryBody by remember{mutableStateOf("")};var retryId by remember{mutableStateOf("")}
 suspend fun load(){val r=api.call(session,site,"specialist_count_snapshot") as? JSONObject?:error("UNCONFIRMED");require(r.has("lots")&&r.has("observations")&&r.optBoolean("can_decide")==manage);data=r}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;notice="";scope.launch{try{block()}catch(c:CancellationException){throw c}catch(_:Exception){notice="unknown"}finally{busy=false}}}
 fun status(s:String)=when(s){"pending"->t("En attente de validation","Awaiting review");"applied"->t("Ajustement confirmé","Adjustment confirmed");"gain_review"->t("Excédent transmis pour valorisation","Surplus forwarded for valuation");"rejected"->t("Refusé","Rejected");"approved"->t("Approuvé","Approved");else->s}
 Text(if(manage)t("Inventaires à contrôler","Inventory reviews")else t("Mes comptages physiques","My physical counts"),style=MaterialTheme.typography.titleMedium)
 OutlinedButton(enabled=!busy,onClick={run{load()}}){Text(t("Consulter les inventaires","View inventory counts"))}
 val d=data
 if(d!=null&&!manage){
  d.rows("lots").forEach{x->val id=x.optString("id");OutlinedButton(enabled=!busy,onClick={lot=id;qty="";reason=""}){Text((if(lot==id)"✓ " else "")+x.optString("name")+" · "+x.optString("lot_label")+" · "+x.optLong("remaining_milli")/1000.0+" "+x.optString("unit"))}}
  val chosen=d.rows("lots").firstOrNull{it.optString("id")==lot};val n=specialistCountMilli(qty)
  if(chosen!=null){
   Text(t("Péremption : ","Expiry: ")+chosen.optString("expires_on","—"))
   OutlinedTextField(qty,{qty=it.take(12)},enabled=!busy,label={Text(t("Quantité physique","Physical quantity")+" ("+chosen.optString("unit")+")")})
   OutlinedTextField(reason,{reason=it.take(500)},enabled=!busy,label={Text(t("Motif / observation","Reason / observation"))})
   Button(enabled=!busy&&n!=null&&reason.trim().length>=5,onClick={run{
    val body=JSONObject().put("lot_id",lot).put("expected_milli",chosen.optLong("remaining_milli")).put("counted_milli",requireNotNull(n)).put("reason",reason.trim())
    if(retryBody!=body.toString()){retryBody=body.toString();retryId=UUID.randomUUID().toString()}
    body.put("request_id",retryId);val r=api.call(session,site,"specialist_count_submit",body) as? String?:error("UNCONFIRMED");UUID.fromString(r)
    retryBody="";retryId="";lot="";qty="";reason="";notice="submitted"
    try{load()}catch(c:CancellationException){throw c}catch(_:Exception){data=null}
   }}){Text(t("Transmettre le comptage","Submit count"))}
  }
 }
 d?.rows("observations")?.forEach{x->
  Text(x.optString("name")+" · "+x.optString("lot_label"),style=MaterialTheme.typography.titleMedium)
  Text((x.optLong("expected_milli")/1000.0).toString()+" → "+x.optLong("counted_milli")/1000.0+" "+x.optString("unit")+" · "+status(x.optString("state"))+if(x.isNull("gain_state"))"" else " · "+status(x.optString("gain_state")))
  Text(x.optString("reason"))
  if(manage&&x.optString("state")=="pending")OutlinedButton(enabled=!busy,onClick={selected=x.optString("id");proof=""}){Text(t("Contrôler ce comptage","Review count"))}
 }
 if(selected.isNotBlank()&&d?.rows("observations")?.any{it.optString("id")==selected&&it.optString("state")=="pending"}==true){
  OutlinedTextField(proof,{proof=it.take(500)},enabled=!busy,label={Text(t("Justification de la décision","Decision evidence"))})
  listOf("approved" to t("Valider le comptage","Approve count"),"rejected" to t("Refuser","Reject")).forEach{(decision,label)->OutlinedButton(enabled=!busy&&proof.trim().length>=5,onClick={run{
   val r=api.call(session,site,"specialist_count_decide",JSONObject().put("count_id",selected).put("decision",decision).put("evidence",proof.trim())) as? String?:error("UNCONFIRMED")
   require(r in listOf("applied","gain_review","rejected"));selected="";proof="";notice=r
   try{load()}catch(c:CancellationException){throw c}catch(_:Exception){data=null}
  }}){Text(label)}}
 }
 if(notice.isNotBlank())Text(when(notice){"unknown"->t("Résultat non confirmé. Actualisez avant de réessayer.","Result unconfirmed. Refresh before retrying.");"submitted"->t("Comptage transmis, stock inchangé avant validation.","Count submitted; stock unchanged until approval.");else->status(notice)})
}
@Composable internal fun ZippleSpecialistTask(api:ZippleBusiness,session:Session,site:String,task:JSONObject,role:String,en:Boolean,onChange:()->Unit){
 val t:(String,String)->String={a,b->if(en)b else a}
 val scope=rememberCoroutineScope();var note by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var failed by remember{mutableStateOf(false)}
 var retryBody by remember{mutableStateOf("")};var retryId by remember{mutableStateOf("")}
 Text(task.optString("title"),style=MaterialTheme.typography.titleMedium);Text(task.optString("detail"))
 val state=task.optString("state")
 Text(if(state=="open")t("À faire","To do")else t("En cours","In progress"))
 OutlinedTextField(note,{note=it.take(1000)},enabled=!busy,label={Text(t("Compte rendu","Work note"))})
 Button(enabled=!busy&&note.trim().length>=5&&state in listOf("open","in_progress"),onClick={
  busy=true;failed=false;scope.launch{try{
   val body=JSONObject().put("role",role).put("work_id",task.optString("id")).put("expected_state",state).put("note",note.trim())
   if(retryBody!=body.toString()){retryBody=body.toString();retryId=UUID.randomUUID().toString()};body.put("request_id",retryId)
   require(api.call(session,site,"specialist_task_advance",body)==true);onChange()
  }catch(c:CancellationException){throw c}catch(_:Exception){failed=true}finally{busy=false}}
 }){Text(if(state=="open")t("Commencer","Start")else t("Terminer","Complete"))}
 if(failed)Text(t("Action non confirmée. Actualisez avant de réessayer.","Action unconfirmed. Refresh before retrying."))
}
