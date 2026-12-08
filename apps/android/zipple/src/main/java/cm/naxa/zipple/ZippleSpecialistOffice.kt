package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

private fun officeToday()=LocalDate.now(ZoneId.of("Africa/Douala"))
@Composable internal fun ZippleFinanceRead(api:ZippleBusiness,session:Session,site:String,en:Boolean,multisite:Boolean=false){
 val t:(String,String)->String={a,b->if(en)b else a}
 val scope=rememberCoroutineScope()
 var from by remember{mutableStateOf(officeToday().withDayOfMonth(1).toString())}
 var to by remember{mutableStateOf(officeToday().toString())}
 var data by remember{mutableStateOf<JSONObject?>(null)}
 var busy by remember{mutableStateOf(false)};var failed by remember{mutableStateOf(false)}
 val valid=runCatching{val a=LocalDate.parse(from);val b=LocalDate.parse(to);a<=b&&b<=officeToday()&&java.time.temporal.ChronoUnit.DAYS.between(a,b)<=365}.getOrDefault(false)
 Text(if(multisite)t("Comparaison des établissements","Site comparison")else t("Journaux et balance","Journals and balances"),style=MaterialTheme.typography.titleMedium)
 OutlinedTextField(from,{from=it.take(10);data=null},enabled=!busy,label={Text(t("Du (AAAA-MM-JJ)","From (YYYY-MM-DD)"))})
 OutlinedTextField(to,{to=it.take(10);data=null},enabled=!busy,label={Text(t("Au (AAAA-MM-JJ)","To (YYYY-MM-DD)"))})
 Button(enabled=!busy&&valid,onClick={busy=true;failed=false;data=null;scope.launch{
  try{val v=api.call(session,site,if(multisite)"experience_multisite" else "accountant_workspace",JSONObject().put("from",from).put("to",to)) as? JSONObject?:error("UNCONFIRMED");require(if(multisite)v.has("sites") else v.has("accounts")&&v.has("entries")&&v.has("pending"));data=v}
  catch(c:CancellationException){throw c}catch(_:Exception){failed=true}finally{busy=false}
 }}){Text(t("Consulter","View"))}
 if(failed)Text(t("Données non confirmées. Vérifiez votre connexion et vos droits.","Unconfirmed data. Check connection and permissions."))
 data?.let{d->
  if(multisite)d.rows("sites").forEach{x->val m=x.optJSONObject("metrics");Text(x.optString("name")+" · "+if(x.optString("space")=="snack_bar")"Snack-Bar" else "Restaurant-Bar",style=MaterialTheme.typography.titleMedium)
   Text(t("Ventes enregistrées : ","Recorded sales: ")+(m?.optString("recorded_xaf")?:"—")+" FCFA")
   Text(t("Coûts connus : ","Known costs: ")+(m?.optString("known_cost_xaf")?.takeUnless{it=="null"}?:"—")+" FCFA")
   Text(t("Stocks au seuil : ","Low stock: ")+(m?.optString("current_low_stock")?:"—"))
  }else{
   Text(t("Clôturé jusqu’au : ","Closed through: ")+d.optString("closed_through").takeUnless{it=="null"}.orEmpty()+" · "+t("Écritures : ","Entries: ")+d.optLong("entry_count"))
   Text(t("Balance des comptes","Account balances"),style=MaterialTheme.typography.titleMedium)
   d.rows("accounts").forEach{a->Text(a.optString("code")+" · "+a.optString("label")+" : "+a.optString("balance_xaf")+" FCFA")}
   Text(t("Journal — 200 dernières écritures","Journal — latest 200 entries"),style=MaterialTheme.typography.titleMedium)
   d.rows("entries").forEach{e->Text(e.optString("entry_date")+" · "+e.optString("journal_code")+" · "+e.optString("label")+" · "+e.optString("amount_xaf")+" FCFA")
    e.rows("lines").forEach{l->Text((if(l.optString("side")=="debit")t("Débit","Debit")else t("Crédit","Credit"))+" · "+(d.rows("accounts").firstOrNull{it.optString("id")==l.optString("account_id")}?.optString("code")?:"—")+" · "+l.optString("amount_xaf")+" FCFA")}
   }
   Text(t("Pièces à comptabiliser (200 max.)","Unposted sources (max. 200)"),style=MaterialTheme.typography.titleMedium)
   d.rows("pending").forEach{p->Text(p.optString("entry_date")+" · "+p.optString("label")+" · "+p.optString("amount_xaf")+" FCFA")}
   Text(t("Consultation uniquement. Les droits d’écriture restent inchangés.","Read only. Posting permissions remain unchanged."))
  }
 }
}
@Composable internal fun ZippleSalesRead(api:ZippleBusiness,session:Session,site:String,en:Boolean,manage:Boolean){
 val t:(String,String)->String={a,b->if(en)b else a}
 val scope=rememberCoroutineScope()
 var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var notice by remember{mutableStateOf("")}
 var customer by remember{mutableStateOf("")};var member by remember{mutableStateOf("")};var title by remember{mutableStateOf("")};var due by remember{mutableStateOf(officeToday().toString())};var channel by remember{mutableStateOf("telephone")}
 var retryBody by remember{mutableStateOf("")};var retryId by remember{mutableStateOf("")}
 suspend fun load(){val v=api.call(session,site,"sales_workspace") as? JSONObject?:error("UNCONFIRMED");require(v.optBoolean("manage")==manage&&v.has("customers")&&v.has("followups")&&v.has("employees")&&v.has("assignments")&&v.has("objectives"));data=v;if(v.rows("customers").none{it.optString("id")==customer})customer="";if(v.rows("employees").none{it.optString("id")==member})member=""}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;notice="";scope.launch{try{block()}catch(c:CancellationException){throw c}catch(_:Exception){data=null;customer="";member="";title="";retryBody="";retryId="";notice="unknown"}finally{busy=false}}}
 LaunchedEffect(session.member,session.token,site,data!=null){if(data==null)return@LaunchedEffect;while(true){delay(15000);if(!busy)run{load()}}}
 fun assign(c:String,m:String,enable:Boolean){run{require(api.call(session,site,"sales_assign",JSONObject().put("customer_id",c).put("member_id",m).put("enabled",enable))==true);load();notice="confirmed"}}
 Text(if(manage)t("Affectation commerciale","Sales assignments")else t("Mon portefeuille commercial","My sales portfolio"),style=MaterialTheme.typography.titleMedium)
 OutlinedButton(enabled=!busy,onClick={run{load()}}){Text(t("Actualiser le portefeuille","Refresh portfolio"))}
 data?.let{d->
  fun label(id:String)=d.rows("customers").firstOrNull{it.optString("id")==id}?.optString("display_name")?:"—"
  Text(d.rows("customers").size.toString()+" "+t("clients affichés","customers displayed"))
  d.rows("customers").forEach{x->val id=x.optString("id");OutlinedButton(enabled=!busy,onClick={customer=id}){Text((if(customer==id)"✓ " else "")+x.optString("display_name")+if(!manage&&!x.isNull("phone"))" · "+x.optString("phone")else "")}}
  if(manage){
   d.rows("employees").forEach{x->val id=x.optString("id");OutlinedButton(enabled=!busy,onClick={member=id}){Text((if(member==id)"✓ " else "")+x.optString("label"))}}
   Button(enabled=!busy&&d.rows("customers").any{it.optString("id")==customer}&&d.rows("employees").any{it.optString("id")==member},onClick={assign(customer,member,true)}){Text(t("Attribuer","Assign"))}
   d.rows("assignments").forEach{x->Text(label(x.optString("customer_id"))+" · "+(d.rows("employees").firstOrNull{it.optString("id")==x.optString("member_id")}?.optString("label")?:"—"));OutlinedButton(enabled=!busy,onClick={assign(x.optString("customer_id"),x.optString("member_id"),false)}){Text(t("Retirer","Revoke"))}}
  }else{
   Text(t("Planifier une relance","Plan a follow-up"),style=MaterialTheme.typography.titleMedium)
   OutlinedTextField(title,{title=it.take(160)},enabled=!busy,label={Text(t("Objet","Subject"))})
   listOf("telephone" to t("Téléphone","Phone"),"whatsapp" to "WhatsApp","in_person" to t("En personne","In person")).forEach{(v,l)->OutlinedButton(enabled=!busy,onClick={channel=v}){Text((if(channel==v)"✓ " else "")+l)}}
   OutlinedTextField(due,{due=it.take(10)},enabled=!busy,label={Text(t("Échéance (AAAA-MM-JJ)","Due (YYYY-MM-DD)"))})
   Button(enabled=!busy&&d.rows("customers").any{it.optString("id")==customer}&&title.isNotBlank()&&runCatching{LocalDate.parse(due)}.isSuccess,onClick={run{
    val body=JSONObject().put("customer_id",customer).put("title",title.trim()).put("channel",channel).put("due_on",due)
    if(retryBody!=body.toString()){retryBody=body.toString();retryId=UUID.randomUUID().toString()}
    body.put("request_id",retryId);val r=api.call(session,site,"sales_followup",body) as? String?:error("UNCONFIRMED");UUID.fromString(r);retryBody="";retryId="";title="";load();notice="confirmed"
   }}){Text(t("Planifier","Plan"))}
   Text(t("Mes relances","My follow-ups"),style=MaterialTheme.typography.titleMedium)
   d.rows("followups").forEach{x->Text(label(x.optString("customer_id"))+" · "+x.optString("title")+" · "+x.optString("due_on"));if(x.isNull("completed_at"))OutlinedButton(enabled=!busy,onClick={run{require(api.call(session,site,"sales_followup_complete",JSONObject().put("followup_id",x.optString("id")))==true);load();notice="confirmed"}}){Text(t("Marquer effectuée","Mark done"))}else Text(t("Terminée","Completed"))}
   Text(t("Mes objectifs","My objectives"),style=MaterialTheme.typography.titleMedium)
   d.rows("objectives").forEach{x->Text(x.optString("title")+" · "+x.optString("detail")+" · "+x.optString("due_at"))}
   Text(t("Aucun message ni appel n’est envoyé automatiquement.","No automatic message or call is sent."))
  }
 }
 if(notice.isNotBlank())Text(if(notice=="confirmed")t("Action confirmée.","Action confirmed.")else t("Résultat non confirmé. Actualisez avant de réessayer.","Result unconfirmed. Refresh before retrying."))
}
