package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun ZippleCollaborativeReview(api:ZippleBusiness,session:Session,site:String,en:Boolean,enabled:Boolean){
 val t:(String,String)->String={a,b->if(en)b else a}
 val scope=rememberCoroutineScope()
 var expanded by remember{mutableStateOf(false)}
 var data by remember{mutableStateOf<JSONObject?>(null)}
 var selected by remember{mutableStateOf<JSONObject?>(null)}
 var reason by remember{mutableStateOf("")};var attested by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var notice by remember{mutableStateOf("")};var generation by remember{mutableIntStateOf(0)}
 LaunchedEffect(enabled){if(!enabled){generation++;data=null;selected=null;reason="";attested=false;busy=false;notice=""}}
 fun run(release:Boolean=false){
  val p=selected
  if(!enabled||busy||release&&(p==null||!attested||reason.trim().length<10))return
  busy=true;notice="";val g=++generation
  scope.launch{
   try{
    if(release&&p!=null){
     require(api.call(session,site,"collaboration_review_release",JSONObject().put("member_id",p.optString("member_id")).put("request_id",p.optString("request_id")).put("no_funds_retained",true).put("reason",reason.trim()))==true)
     if(g!=generation)return@launch;selected=null;reason="";attested=false;notice="released"
    }
    val v=api.call(session,site,"collaboration_review_list") as? JSONObject?:error("UNCONFIRMED")
    require(v.has("pending")&&v.has("released"));if(g==generation)data=v
   }catch(c:CancellationException){throw c}catch(_:Exception){if(g==generation){data=null;notice="unknown"}}finally{if(g==generation)busy=false}
  }
 }
 OutlinedButton(onClick={expanded=!expanded}){Text(t("Contrôle des règlements en attente","Review pending payments"))}
 if(expanded)Column(Modifier.fillMaxWidth().padding(8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text(t("Contrôlez la caisse et les justificatifs : aucun fonds ne doit rester détenu. Cette action ne rembourse pas et ne confirme aucun paiement.","Check cash and evidence: no funds may remain held. This action neither refunds nor confirms a payment."))
  TextButton(enabled=enabled&&!busy,onClick={run()}){Text(t("Consulter les opérations à contrôler","View operations to review"))}
  val d=data
  if(d!=null){
   if(d.rows("pending").isEmpty())Text(t("Aucune opération à contrôler.","No operations to review."))
   d.rows("pending").forEach{p->Text(p.optString("table_label")+" · "+p.optLong("amount_xaf")+" FCFA · "+p.optString("method"));Text(p.optString("request_id"));OutlinedButton(enabled=enabled&&!busy,onClick={selected=p;reason="";attested=false;notice=""}){Text(t("Contrôler cette opération","Review this operation"))}}
   val p=selected
   if(p!=null&&d.rows("pending").any{it.optString("member_id")==p.optString("member_id")&&it.optString("request_id")==p.optString("request_id")}){
    Text(p.optString("table_label")+" · "+p.optLong("amount_xaf")+" FCFA")
    OutlinedTextField(reason,{reason=it.take(500)},enabled=enabled&&!busy,label={Text(t("Justificatif du contrôle","Review evidence"))})
    Row{Checkbox(checked=attested,enabled=enabled&&!busy,onCheckedChange={attested=it});Text(t("J’atteste qu’aucun fonds n’est conservé au titre de cette opération.","I confirm no funds are retained for this operation."))}
    Button(enabled=enabled&&!busy&&attested&&reason.trim().length>=10,onClick={run(true)}){Text(t("Libérer sans encaissement","Release without collection"))}
   }
   if(d.rows("released").isNotEmpty())Text(t("Historique des libérations","Release history"),style=MaterialTheme.typography.titleMedium)
   d.rows("released").forEach{p->Text(p.optString("request_id")+" · "+p.optString("reason"))}
  }
  if(notice.isNotBlank())Text(if(notice=="released")t("Intention libérée, aucun encaissement enregistré.","Intent released; no collection recorded.")else t("Résultat non confirmé. Ne percevez rien de nouveau avant vérification.","Result unconfirmed. Do not collect again before checking."))
 }
}
