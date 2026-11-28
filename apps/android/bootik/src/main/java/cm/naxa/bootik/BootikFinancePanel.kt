package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID

@Composable fun BootikFinancePanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope()
 var page by remember{mutableStateOf("accounts")};var days by remember{mutableStateOf(30)};var sites by remember{mutableStateOf(setOf(site))}
 var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")}
 var code by remember{mutableStateOf("")};var label by remember{mutableStateOf("")};var category by remember{mutableStateOf("cash")}
 var journal by remember{mutableStateOf("general")};var memo by remember{mutableStateOf("")};var date by remember{mutableStateOf("")};var amount by remember{mutableStateOf("")}
 var debit by remember{mutableStateOf("")};var credit by remember{mutableStateOf("")};var source by remember{mutableStateOf("")}
 val pending=remember{mutableMapOf<String,Pair<String,String>>()}
 val categories=listOf("cash" to "Caisse","bank" to "Banque","mobile_money" to "Mobile Money","receivable" to "Créances","payable" to "Dettes","inventory" to "Stocks","revenue" to "Produits","expense" to "Charges","equity" to "Capitaux","other" to "Autre")
 val journals=listOf("general" to "Opérations diverses","sales" to "Ventes","purchases" to "Achats","cash" to "Caisse","bank" to "Banque")
 fun rows(a:JSONArray?)=if(a==null)emptyList() else (0 until a.length()).map{a.getJSONObject(it)}
 suspend fun call(action:String,p:JSONObject)=api.operation(session,site,action,p.put("activity_id",activity))
 fun run(block:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Opération non confirmée. Vérifiez les données, la formule et les droits."}finally{busy=false}}}
 suspend fun refresh(){data=call("finance-state",JSONObject().put("sites",JSONArray(sites.toList())).put("days",days))}
 suspend fun commit(action:String,p:JSONObject,field:String){val fp=p.toString();val previous=pending[action];val id=if(previous?.first==fp)previous.second else UUID.randomUUID().toString().also{pending[action]=fp to it};check(call(action,p.put("request_id",id)).getString(field)==id);pending.remove(action);message="Opération confirmée.";try{refresh()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){data=null;message="Opération confirmée. Rechargez la comptabilité."}}
 val accounts=rows(data?.optJSONArray("accounts"));val entries=rows(data?.optJSONArray("entries"));val sources=rows(data?.optJSONArray("pending"))
 val selected=sources.firstOrNull{it.getString("kind")+":"+it.getString("source_id")==source};val value=selected?.getString("amount_fcfa")?:amount
 val valid=value.toLongOrNull()?.let{it in 1..9007199254740991L}==true
 Text("Comptabilité et comptes",style=MaterialTheme.typography.titleMedium)
 Text("Plan par activité, écritures par site. États de gestion non certifiés.")
 listOf("accounts" to "Plan de comptes","journal" to "Journal et écritures","balance" to "Balance et grand livre","sites" to "Consolidation multisite").forEach{(k,l)->Row{RadioButton(page==k,{page=k},enabled=!busy);Text(l)}}
 Row{listOf(30,90,365).forEach{d->Row{RadioButton(days==d,{days=d;data=null;source=""},enabled=!busy);Text("$d j")}}}
 Button(enabled=!busy,onClick={run{refresh();source=""}}){Text("Charger la comptabilité")}
 if(page=="accounts"){
  if(session.role=="promoteur"){
   OutlinedTextField(code,{if(it.length<=20)code=it},label={Text("Code comptable")},enabled=!busy)
   OutlinedTextField(label,{if(it.length<=120)label=it},label={Text("Libellé du compte")},enabled=!busy)
   categories.forEach{(k,l)->Row{RadioButton(category==k,{category=k},enabled=!busy);Text(l)}}
   Button(enabled=!busy&&code.trim().length>=2&&label.trim().length>=2,onClick={run{commit("finance-account-create",JSONObject().put("code",code.trim()).put("label",label.trim()).put("category",category),"account_id");code="";label=""}}){Text("Créer le compte comptable")}
  }
  accounts.forEach{Text(it.getString("code")+" — "+it.getString("label")+" · "+(categories.firstOrNull{p->p.first==it.getString("category")}?.second?:"Autre"))}
 }
 if(page=="journal"){
  Text("Pièces du site actif (100 maximum) ; affectation explicite.")
  Row{RadioButton(source=="",{source=""},enabled=!busy);Text("Écriture manuelle")}
  sources.forEach{x->val id=x.getString("kind")+":"+x.getString("source_id");Row{RadioButton(source==id,{source=id},enabled=!busy);Text(x.getString("event_date")+" · "+x.getString("label")+" · "+x.getString("amount_fcfa")+" FCFA")}}
  journals.forEach{(k,l)->Row{RadioButton(journal==k,{journal=k},enabled=!busy);Text(l)}}
  OutlinedTextField(memo,{if(it.length<=200)memo=it},label={Text("Libellé écriture")},enabled=!busy)
  if(selected==null){OutlinedTextField(date,{date=it},label={Text("Date écriture AAAA-MM-JJ")},enabled=!busy);OutlinedTextField(amount,{amount=it},label={Text("Montant FCFA")},enabled=!busy)}
  Text("Compte débité");accounts.forEach{x->val id=x.getString("id");Row{RadioButton(debit==id,{debit=id},enabled=!busy);Text(x.getString("code")+" "+x.getString("label"))}}
  Text("Compte crédité");accounts.forEach{x->val id=x.getString("id");Row{RadioButton(credit==id,{credit=id},enabled=!busy);Text(x.getString("code")+" "+x.getString("label"))}}
  Button(enabled=!busy&&data!=null&&valid&&debit.isNotBlank()&&credit.isNotBlank()&&debit!=credit&&memo.trim().length>=3&&(selected!=null||date.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}"))),onClick={run{
   val ls=JSONArray().put(JSONObject().put("account_id",debit).put("debit_fcfa",value).put("credit_fcfa","0")).put(JSONObject().put("account_id",credit).put("debit_fcfa","0").put("credit_fcfa",value))
   commit("finance-post",JSONObject().put("journal",journal).put("label",memo.trim()).put("source_kind",selected?.getString("kind")?:"manual").put("source_id",selected?.getString("source_id")?:JSONObject.NULL).put("entry_date",if(selected==null)date else JSONObject.NULL).put("lines",ls),"entry_id");source="";memo="";amount=""
  }}){Text("Valider l’écriture équilibrée")}
  Text((data?.optString("entry_count")?:"0")+" écritures — 200 premières affichées")
  entries.forEach{e->Text(e.getString("entry_date")+" · "+e.getString("site_name")+" · "+e.getString("label")+" · "+e.getString("amount_fcfa")+" FCFA");rows(e.getJSONArray("lines")).forEach{l->Text((accounts.firstOrNull{it.getString("id")==l.getString("account_id")}?.getString("code")?:"Compte")+" · D "+l.getString("debit_fcfa")+" · C "+l.getString("credit_fcfa"))}}
 }
 if(page=="balance"){
  data?.let{Text("Débit "+it.getString("total_debit_fcfa")+" · Crédit "+it.getString("total_credit_fcfa")+" FCFA")}
  accounts.forEach{x->Text(x.getString("code")+" "+x.getString("label")+" · D "+x.getString("debit_fcfa")+" · C "+x.getString("credit_fcfa")+" · Net "+x.getString("net_fcfa"));entries.forEach{e->rows(e.getJSONArray("lines")).filter{it.getString("account_id")==x.getString("id")}.forEach{l->Text(e.getString("entry_date")+" · "+e.getString("site_name")+" · "+e.getString("label")+" · D "+l.getString("debit_fcfa")+" / C "+l.getString("credit_fcfa"))}}}
  Text("Balance sur la période, hors soldes d'ouverture ; grand livre limité aux 200 écritures affichées.")
 }
 if(page=="sites"){
  Text("Consolidation multisite PREMIUM")
  session.sites.forEach{s->Row{Checkbox(s.id in sites,{checked->sites=if(checked)sites+s.id else sites-s.id;data=null;source=""},enabled=!busy&&s.id!=site);Text(s.name)}}
  Button(enabled=!busy,onClick={run{refresh();source=""}}){Text("Consolider les sites sélectionnés")}
  rows(data?.optJSONArray("site_totals")).forEach{Text(it.getString("display_name")+" · "+it.getString("entry_count")+" écritures · D "+it.getString("debit_fcfa")+" · C "+it.getString("credit_fcfa"))}
 }
 Text(message);Text("Aucun paiement exécuté. Plan et affectations à valider par le référent comptable.")
}
