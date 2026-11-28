package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID
@Composable fun BootikManagementPanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope()
 var page by remember{mutableStateOf("goals")};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")}
 var goals by remember{mutableStateOf<JSONObject?>(null)};var charges by remember{mutableStateOf<JSONObject?>(null)}
 var period by remember{mutableStateOf("monthly")};var start by remember{mutableStateOf("")};var target by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")}
 var label by remember{mutableStateOf("")};var category by remember{mutableStateOf("rent")};var cadence by remember{mutableStateOf("monthly")};var first by remember{mutableStateOf("")};var end by remember{mutableStateOf("")};var expected by remember{mutableStateOf("")};var center by remember{mutableStateOf("")}
 var slot by remember{mutableStateOf("")};var actual by remember{mutableStateOf("")};var reference by remember{mutableStateOf("")};var entry by remember{mutableStateOf("")}
 val pending=remember{mutableMapOf<String,Pair<String,String>>()}
 fun rows(a:JSONArray?)=if(a==null)emptyList() else (0 until a.length()).map{a.getJSONObject(it)}
 fun money(v:String)=v.toLongOrNull()?.let{it in 1..9007199254740991L}==true&&v.all{it in '0'..'9'}
 fun date(v:String)=v.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}"))
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p.put("activity_id",activity))
 fun run(block:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Opération non confirmée. Vérifiez les données et les droits."}finally{busy=false}}}
 suspend fun loadGoals(){goals=call("objective-state")}
 suspend fun loadCharges(){charges=call("charge-state")}
 suspend fun save(a:String,p:JSONObject,refresh:suspend()->Unit){val fp=p.toString();val prev=pending[a];val id=if(prev?.first==fp)prev.second else UUID.randomUUID().toString().also{pending[a]=fp to it};check(call(a,p.put("request_id",id)).getString("event_id")==id);pending.remove(a);message="Opération confirmée.";try{refresh()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){goals=null;charges=null;message="Opération confirmée. Rechargez les données."}}
 val categories=listOf("rent" to "Loyer","utilities" to "Eau / électricité","internet" to "Internet","tax" to "Taxes","transport" to "Transport","fuel" to "Carburant","maintenance" to "Entretien","payroll" to "Salaires","bank_fees" to "Frais bancaires","cleaning" to "Nettoyage","administration" to "Administration","other" to "Autre")
 Text("Objectifs et charges",style=MaterialTheme.typography.titleMedium)
 Row{RadioButton(page=="goals",{page="goals"},enabled=!busy);Text("Objectifs commerciaux")};Row{RadioButton(page=="charges",{page="charges"},enabled=!busy);Text("Charges et échéances")}
 if(page=="goals"){
  Button(enabled=!busy,onClick={run{loadGoals()}}){Text("Charger les objectifs")}
  listOf("daily" to "Jour","monthly" to "Mois","annual" to "Année").forEach{(k,l)->Row{RadioButton(period==k,{period=k},enabled=!busy);Text(l)}}
  OutlinedTextField(start,{start=it},label={Text("Début objectif AAAA-MM-JJ")},enabled=!busy)
  OutlinedTextField(target,{target=it},label={Text("Objectif FCFA")},enabled=!busy)
  OutlinedTextField(reason,{if(it.length<=500)reason=it},label={Text("Motif objectif")},enabled=!busy)
  Button(enabled=!busy&&date(start)&&money(target)&&reason.trim().length>=3,onClick={run{save("objective-create",JSONObject().put("period_type",period).put("period_start",start).put("target_fcfa",target).put("reason",reason.trim())){loadGoals()}}}){Text("Enregistrer l’objectif")}
  rows(goals?.optJSONArray("items")).forEach{x->Text(x.getString("period_start")+" — "+x.getString("period_end")+" · Version "+x.getString("version")+" · "+x.getString("reason"));Text("Objectif "+x.getString("target_fcfa")+" FCFA · Ventes enregistrées "+x.getString("actual_fcfa")+" FCFA · "+x.getString("progress_pct")+"%");Text("Projection "+(if(x.isNull("projection_fcfa"))"Non disponible" else x.getString("projection_fcfa")+" FCFA")+" · Effort supplémentaire/jour "+(if(x.isNull("daily_recovery_fcfa"))"Non disponible" else x.getString("daily_recovery_fcfa")+" FCFA"))}
  Text("Projection indicative PREMIUM ; ventes enregistrées ≠ encaissements.")
 }
 if(page=="charges"){
  Button(enabled=!busy,onClick={run{loadCharges()}}){Text("Charger les charges")}
  OutlinedTextField(label,{if(it.length<=160)label=it},label={Text("Libellé charge")},enabled=!busy)
  categories.forEach{(k,l)->Row{RadioButton(category==k,{category=k},enabled=!busy);Text(l)}}
  listOf("once" to "Ponctuelle","monthly" to "Mensuelle","annual" to "Annuelle").forEach{(k,l)->Row{RadioButton(cadence==k,{cadence=k},enabled=!busy);Text(l)}}
  OutlinedTextField(first,{first=it},label={Text("Première échéance AAAA-MM-JJ")},enabled=!busy)
  if(cadence!="once")OutlinedTextField(end,{end=it},label={Text("Fin échéancier AAAA-MM-JJ")},enabled=!busy)
  OutlinedTextField(expected,{expected=it},label={Text("Montant prévu FCFA")},enabled=!busy)
  OutlinedTextField(center,{if(it.length<=100)center=it},label={Text("Centre de coût")},enabled=!busy)
  Button(enabled=!busy&&label.trim().length>=3&&date(first)&&(cadence=="once"||date(end))&&money(expected),onClick={run{save("charge-action",JSONObject().put("kind","plan").put("label",label.trim()).put("category",category).put("cadence",cadence).put("first_due",first).put("ends_on",if(cadence=="once")first else end).put("expected_fcfa",expected).put("cost_center",center.trim())){loadCharges()}}}){Text("Créer l’échéancier")}
  charges?.let{Text("Restant confirmé : "+it.getString("confirmed_outstanding_fcfa")+" FCFA · Prévu non confirmé : "+it.getString("planned_unconfirmed_fcfa")+" FCFA")}
  val items=rows(charges?.optJSONArray("items"));fun keyOf(x:JSONObject)=x.getString("plan_id")+":"+x.getString("due_date")
  val sel=items.firstOrNull{keyOf(it)==slot}
  items.forEach{x->Row{RadioButton(slot==keyOf(x),{slot=keyOf(x);actual="";reference="";entry=""},enabled=!busy);Text(x.getString("due_date")+" · "+x.getString("label")+" · "+x.getString("expected_fcfa")+" FCFA")}}
  if(sel!=null&&sel.isNull("occurrence_id")){
   OutlinedTextField(actual,{actual=it},label={Text("Montant réel FCFA")},enabled=!busy);OutlinedTextField(reference,{if(it.length<=160)reference=it},label={Text("Référence justificatif")},enabled=!busy)
   Button(enabled=!busy&&money(actual)&&reference.isNotBlank(),onClick={run{save("charge-action",JSONObject().put("kind","occurrence").put("plan_id",sel.getString("plan_id")).put("due_date",sel.getString("due_date")).put("actual_fcfa",actual).put("reference",reference.trim())){loadCharges()}}}){Text("Confirmer la charge réelle")}
  }else if(sel!=null&&sel.getString("state")!="settled_recorded"){
   Text("Écriture de règlement");rows(charges?.optJSONArray("eligible_entries")).forEach{x->Row{RadioButton(entry==x.getString("id"),{entry=x.getString("id")},enabled=!busy);Text(x.getString("entry_date")+" · "+x.getString("label")+" · "+x.getString("amount_fcfa")+" FCFA")}}
   Button(enabled=!busy&&entry.isNotBlank(),onClick={run{save("charge-action",JSONObject().put("kind","settle").put("occurrence_id",sel.getString("occurrence_id")).put("entry_id",entry)){loadCharges()};entry=""}}){Text("Rattacher le règlement comptabilisé")}
  }
  val states=mapOf("planned" to "Prévu","overdue_unconfirmed" to "Échéance dépassée non confirmée","open" to "Ouvert","overdue" to "En retard","partial" to "Partiel","settled_recorded" to "Réglé déclaré")
  items.forEach{x->Text(x.getString("label")+" · "+(states[x.getString("state")]?:"Inconnu")+" · Réel "+(if(x.isNull("actual_fcfa"))"Non confirmé" else x.getString("actual_fcfa"))+" · Rattaché "+x.getString("paid_fcfa")+" FCFA")}
  Text("Échéances à 90 jours, 200 affichées maximum. Aucun nouveau paiement ni double écriture.")
 }
 Text(message)
}
