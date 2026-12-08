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

@Composable internal fun ZippleCollaborativeCash(api:ZippleBusiness,session:Session,site:String,tables:List<JSONObject>,cash:String,en:Boolean,enabled:Boolean,onRefresh:suspend ()->Unit){
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 val scope=rememberCoroutineScope()
 var expanded by remember{mutableStateOf(false)}
 var selected by remember{mutableStateOf("")}
 var quote by remember{mutableStateOf<JSONObject?>(null)}
 var method by remember{mutableStateOf("cash")}
 var reference by remember{mutableStateOf("")}
 var received by remember{mutableStateOf(false)}
 var busy by remember{mutableStateOf(false)}
 var pending by remember{mutableStateOf<JSONObject?>(null)}
 var message by remember{mutableStateOf("")}
 val eligible=tables.filter{it.optString("kind")=="table"&&it.optString("session_id").let{v->v.isNotBlank()&&v!="null"}}
 val exists=eligible.any{it.optString("session_id")==selected}
 val q=quote
 val ids=q?.optJSONArray("group_order_ids")
 val ready=q!=null&&q.optString("mode") in listOf("M1","M3")&&q.optBoolean("group_ready")&&!q.optBoolean("review_required")&&q.optBoolean("can_collect")&&q.optLong("group_due_xaf")>0&&ids!=null&&ids.length() in 1..50
 fun refresh(){
  if(!enabled||busy||pending!=null||!exists)return
  busy=true;quote=null;received=false;message=""
  scope.launch{
   try{val result=api.call(session,site,"collaboration_bill",JSONObject().put("table_session_id",selected)) as? JSONObject?:error("QUOTE")
    require(result.optString("mode") in listOf("M1","M2","M3")&&result.has("group_ready")&&result.optJSONArray("group_order_ids")!=null);quote=result
   }catch(c:CancellationException){throw c}catch(_:Exception){message="quote_error"}finally{busy=false}
  }
 }
 fun collect(){
  if(!enabled||busy||cash.isBlank()||(pending==null&&(!ready||!exists||!received||(method!="cash"&&reference.trim().length<4))))return
  val body=pending?:JSONObject().put("table_session_id",selected).put("cash_id",cash).put("method",method).put("reference",if(method=="cash")JSONObject.NULL else reference.trim()).put("amount_xaf",requireNotNull(q).getLong("group_due_xaf")).put("order_ids",requireNotNull(ids)).put("request_id",UUID.randomUUID().toString()).also{pending=it}
  busy=true;message=""
  scope.launch{
   try{
    require(api.call(session,site,"collaboration_intent_prepare",body)==true)
    val result=api.call(session,site,"collaboration_intent_resume",JSONObject().put("request_id",body.getString("request_id"))) as? String?:error("UNCONFIRMED")
    UUID.fromString(result);pending=null;quote=null;received=false;reference="";message="paid"
    try{onRefresh()}catch(c:CancellationException){throw c}catch(_:Exception){}
   }catch(c:CancellationException){throw c}catch(_:Exception){message="uncertain"}finally{busy=false}
  }
 }
 OutlinedButton(enabled=!busy,onClick={expanded=!expanded}){Text(t("Additions collaboratives","Collaborative bills"))}
 if(expanded)Column(Modifier.fillMaxWidth().padding(8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text(t("Enregistrez uniquement un règlement déjà reçu.","Only record payment already received."))
  eligible.forEach{x->val id=x.optString("session_id");OutlinedButton(enabled=enabled&&!busy&&pending==null,onClick={selected=id;quote=null;received=false;message=""}){Text((if(selected==id)"✓ " else "")+x.optString("label"))}}
  TextButton(enabled=enabled&&!busy&&pending==null&&exists,onClick={refresh()}){Text(t("Consulter l’addition","View bill"))}
  if(q!=null){
   Text(q.optString("mode"))
   if(q.optString("mode")=="M2")Text(t("Règlements individuels par commande.","Individual payment per order."))
   else if(q.optBoolean("review_required"))Text(t("Addition à vérifier avant règlement commun.","Review bill before group settlement."))
   else if(ready){
    Text(q.optLong("group_due_xaf").toString()+" FCFA · "+ids?.length()+" "+t("commandes","orders"),style=MaterialTheme.typography.titleMedium)
    listOf("cash","mtn_momo","orange_money","bank","card").forEach{m->OutlinedButton(enabled=enabled&&!busy&&pending==null,onClick={method=m;reference="";received=false}){Text((if(method==m)"✓ " else "")+m)}}
    if(method!="cash")OutlinedTextField(reference,{reference=it.take(160);received=false},label={Text(t("Référence","Reference"))},enabled=enabled&&!busy&&pending==null)
    Row{Checkbox(checked=received,onCheckedChange={received=it},enabled=enabled&&!busy&&pending==null);Text(t("Je confirme avoir reçu exactement ce montant.","I confirm receipt of this exact amount."))}
    Button(enabled=enabled&&!busy&&cash.isNotBlank()&&(pending!=null||(exists&&received&&(method=="cash"||reference.trim().length>=4))),onClick={collect()}){Text(if(pending!=null)t("Réessayer la même confirmation","Retry same confirmation")else t("Enregistrer le règlement commun","Record group payment"))}
   }else Text(t("Aucun règlement commun disponible.","No group payment available."))
  }
  pending?.let{Text(t("Référence de suivi à conserver : ","Keep this tracking reference: ")+it.optString("request_id"))}
  if(message.isNotEmpty())Text(when(message){"paid"->t("Règlement commun confirmé.","Group payment confirmed.");"uncertain"->t("Résultat non confirmé. Ne percevez pas un second paiement ; réessayez la même confirmation.","Result unconfirmed. Do not take another payment; retry same confirmation.");else->t("Addition collaborative indisponible.","Collaborative bill unavailable.")})
 }
}
