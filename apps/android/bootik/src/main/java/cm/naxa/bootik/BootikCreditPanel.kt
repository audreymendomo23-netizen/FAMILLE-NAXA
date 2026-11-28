package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID
@Composable fun BootikCreditPanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();var data by remember{mutableStateOf<JSONObject?>(null)};var customer by remember{mutableStateOf("")};var limit by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")};var debt by remember{mutableStateOf("")};var entry by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};val pending=remember{mutableMapOf<String,Pair<String,String>>()}
 fun rows(a:JSONArray?)=if(a==null)emptyList()else(0 until a.length()).map{a.getJSONObject(it)}
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p.put("activity_id",activity))
 suspend fun load(){data=call("credit-state")}
 fun run(block:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Opération non confirmée : vérifiez les droits, le plafond et le journal."}finally{busy=false}}}
 suspend fun save(p:JSONObject){val k=p.getString("kind");val fp=p.toString();val old=pending[k];val id=if(old?.first==fp)old.second else UUID.randomUUID().toString().also{pending[k]=fp to it};check(call("credit-action",p.put("request_id",id)).getString("event_id")==id);pending.remove(k);message="Opération crédit confirmée.";try{load()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){data=null;message="Opération confirmée. Rechargez le crédit."}}
 Text("Ardoise et recouvrement",style=MaterialTheme.typography.titleMedium);Text("Plafonds par site, activité et client. Crédit non encaissé.")
 Button(enabled=!busy,onClick={run{load()}}){Text("Charger les créances")}
 data?.let{d->Text("Encours "+d.getString("total_outstanding_fcfa")+" FCFA · Échu "+d.getString("overdue_fcfa")+" FCFA");val aging=d.getJSONObject("aging");Text("Balance âgée : non échu "+aging.getString("not_due")+" · 1–30 j "+aging.getString("1_30")+" · 31–60 j "+aging.getString("31_60")+" · 61–90 j "+aging.getString("61_90")+" · +90 j "+aging.getString("over_90")+" FCFA")
 val customers=rows(d.optJSONArray("customers"))
 if(session.role=="promoteur"){
  customers.forEach{x->Row{RadioButton(customer==x.getString("id"),{customer=x.getString("id");limit=x.getString("limit_fcfa")},enabled=!busy);Text(x.getString("display_name")+" · Plafond "+x.getString("limit_fcfa")+" · Dû "+x.getString("outstanding_fcfa")+" FCFA")}}
  OutlinedTextField(limit,{limit=it},label={Text("Plafond client FCFA")},enabled=!busy);OutlinedTextField(reason,{if(it.length<=500)reason=it},label={Text("Motif plafond")},enabled=!busy)
  Button(enabled=!busy&&customer.isNotBlank()&&limit.matches(Regex("[0-9]{1,16}"))&&limit.toLongOrNull()?.let{it in 0..9007199254740991L}==true&&reason.trim().length>=3,onClick={run{save(JSONObject().put("kind","limit").put("customer_id",customer).put("limit_fcfa",limit).put("reason",reason.trim()))}}){Text("Enregistrer le plafond")}
 }
 Text("Créances");rows(d.optJSONArray("items")).forEach{x->Row{RadioButton(debt==x.getString("checkout_id"),{debt=x.getString("checkout_id")},enabled=!busy&&x.getString("outstanding_fcfa")!="0");Text(x.getString("display_name")+" · "+x.getString("due_date")+" · Dû "+x.getString("outstanding_fcfa")+" FCFA")}}
 Text("Écriture de recouvrement");rows(d.optJSONArray("eligible_entries")).forEach{x->Row{RadioButton(entry==x.getString("id"),{entry=x.getString("id")},enabled=!busy);Text(x.getString("label")+" · "+x.getString("amount_fcfa")+" FCFA")}}
 Button(enabled=!busy&&debt.isNotBlank()&&entry.isNotBlank(),onClick={run{save(JSONObject().put("kind","settle").put("checkout_id",debt).put("entry_id",entry));entry=""}}){Text("Rattacher le recouvrement comptabilisé")}
 };Text("Pas de nouveau mouvement de caisse. Rapprochement bancaire non confirmé.");Text(message)
}
