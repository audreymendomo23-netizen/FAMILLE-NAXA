package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID
import java.math.BigDecimal

@Composable internal fun ZippleSpecialistReceipts(api:ZippleBusiness,session:Session,site:String,en:Boolean,manage:Boolean){
 val t:(String,String)->String={a,b->if(en)b else a};val scope=rememberCoroutineScope()
 var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var status by remember{mutableStateOf("")}
 var purchase by remember{mutableStateOf("")};var qty by remember{mutableStateOf("")};var label by remember{mutableStateOf("")};var expiry by remember{mutableStateOf("")};var note by remember{mutableStateOf("")}
 var selected by remember{mutableStateOf("")};var proof by remember{mutableStateOf("")};var retryBody by remember{mutableStateOf("")};var retryId by remember{mutableStateOf("")}
 suspend fun load(){val v=api.call(session,site,"specialist_receipt_snapshot") as? JSONObject?:error("UNCONFIRMED");require(v.has("orders")&&v.has("proposals")&&v.optBoolean("can_decide")==manage);data=v}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;status="";scope.launch{try{block()}catch(c:CancellationException){throw c}catch(_:Exception){data=null;status="unknown"}finally{busy=false}}}
 val order=data?.rows("orders")?.firstOrNull{it.optString("id")==purchase}
 val n=runCatching{require(qty.trim().matches(Regex("[0-9]{1,7}([.,][0-9]{1,3})?")));BigDecimal(qty.trim().replace(',','.')).movePointRight(3).longValueExact()}.getOrNull()
 val expiryValid=expiry.isBlank()||runCatching{java.time.LocalDate.parse(expiry);true}.getOrDefault(false)
 fun state(s:String)=when(s){"pending"->t("À contrôler","Awaiting review");"accepted"->t("Réception confirmée","Receipt confirmed");else->t("Observation refusée","Observation rejected")}
 Text(if(manage)t("Réceptions à contrôler","Stock receptions to review")else t("Réceptions physiques","Physical receptions"),style=MaterialTheme.typography.titleMedium)
 OutlinedButton(enabled=!busy,onClick={run{load()}}){Text(t("Actualiser les réceptions","Refresh receptions"))}
 if(!manage&&data!=null){
  data?.rows("orders")?.forEach{x->OutlinedButton(enabled=!busy,onClick={purchase=x.optString("id")}){Text((if(purchase==x.optString("id"))"✓ "else "")+x.optString("reference")+" · "+x.optString("name")+" · "+x.optLong("outstanding_milli")/1000.0+" "+x.optString("unit"))}}
  if(order!=null){
   OutlinedTextField(qty,{qty=it.take(12)},enabled=!busy,label={Text(t("Quantité reçue","Quantity received")+" ("+order.optString("unit")+")")})
   OutlinedTextField(label,{label=it.take(100)},enabled=!busy,label={Text(t("Référence du lot","Lot reference"))})
   OutlinedTextField(expiry,{expiry=it.take(10)},enabled=!busy,label={Text(t("Péremption (AAAA-MM-JJ) facultative","Optional expiry (YYYY-MM-DD)"))})
   OutlinedTextField(note,{note=it.take(500)},enabled=!busy,label={Text(t("Observation physique","Physical observation"))})
   Button(enabled=!busy&&n!=null&&n>0&&n<=order.optLong("outstanding_milli")&&label.isNotBlank()&&note.trim().length>=5&&expiryValid,onClick={run{
    val body=JSONObject().put("purchase_id",purchase).put("qty_milli",requireNotNull(n)).put("label",label.trim()).put("expires_on",if(expiry.isBlank())JSONObject.NULL else expiry).put("observation",note.trim())
    val k=body.toString();if(retryBody!=k){retryBody=k;retryId=UUID.randomUUID().toString()};body.put("request_id",retryId)
    val v=api.call(session,site,"specialist_receipt_submit",body) as? String?:error("UNCONFIRMED");UUID.fromString(v);retryBody="";retryId="";purchase="";qty="";label="";expiry="";note="";status="submitted";load()
   }}){Text(t("Transmettre la réception","Submit reception"))}
  }
 }
 data?.rows("proposals")?.forEach{x->Text(x.optString("reference")+" · "+x.optString("name")+" · "+x.optLong("qty_milli")/1000.0+" "+x.optString("unit")+" · "+state(x.optString("state")));Text(x.optString("lot_label")+" · "+x.optString("observation"));if(manage&&x.optString("state")=="pending")OutlinedButton(enabled=!busy,onClick={selected=x.optString("id");proof=""}){Text(t("Contrôler","Review"))}}
 if(manage&&selected.isNotBlank()&&data?.rows("proposals")?.any{it.optString("id")==selected&&it.optString("state")=="pending"}==true){
  OutlinedTextField(proof,{proof=it.take(500)},enabled=!busy,label={Text(t("Justification du contrôle","Review evidence"))})
  listOf("accepted","rejected").forEach{decision->Button(enabled=!busy&&proof.trim().length>=5,onClick={run{require(api.call(session,site,"specialist_receipt_decide",JSONObject().put("proposal_id",selected).put("decision",decision).put("evidence",proof.trim()))==decision);selected="";proof="";status=decision;load()}}){Text(if(decision=="accepted")t("Confirmer la réception","Confirm reception")else t("Refuser l’observation","Reject observation"))}}
 }
 if(status.isNotBlank())Text(when(status){"unknown"->t("Résultat non confirmé. Actualisez avant de réessayer.","Result unconfirmed. Refresh before retrying.");"submitted"->t("Observation transmise, stock inchangé avant validation.","Observation submitted; stock unchanged until approval.");else->state(status)})
}
