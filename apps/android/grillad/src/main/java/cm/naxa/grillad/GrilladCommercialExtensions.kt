package cm.naxa.grillad

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.testTag
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

private fun commercialToday()=LocalDate.now(ZoneId.of("Africa/Douala"))
private fun commercialMoney(s:String)=s.toLongOrNull()?.takeIf{it in 0L..1000000000L}
private fun commercialAmount(j:JSONObject,k:String)=if(j.isNull(k))"—" else j.optString(k)+" F"
private fun commercialTeam(data:JSONObject)=rows(data.optJSONObject("pilotage")?.optJSONArray("team")).filter{it.optString("role") in listOf("seller","manager")&&it.optString("id").isNotBlank()}.distinctBy{it.optString("id")}
private fun commercialEmployeeLabel(e:JSONObject)=e.optString("name").ifBlank{e.optString("role")+" · "+e.optString("id").take(8)}
@Composable private fun CommercialNumber(value:String,set:(String)->Unit,label:String,enabled:Boolean=true){
 OutlinedTextField(value,set,label={Text(label)},singleLine=true,modifier=Modifier.fillMaxWidth(),enabled=enabled,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
}
@Composable private fun CommercialError(message:String){if(message.isNotBlank())GrilladStatusBanner(message,warning=true)}

@Composable internal fun GrilladOffersPanel(items:List<JSONObject>,owner:Boolean,enabled:Boolean,canSell:Boolean,confirmedEvent:String?,request:suspend(JSONObject)->JSONObject,submit:(String,JSONObject)->Unit){
 var expanded by remember{mutableStateOf(false)}
 GrilladActionPanel("Formules, gratuités et remises",expanded,{expanded=!expanded},enabled=enabled){
  val scope=rememberCoroutineScope();val latest by rememberUpdatedState(request)
  var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};var offers by remember{mutableStateOf<List<JSONObject>>(emptyList())}
  var loaded by remember{mutableStateOf(false)}
  var chosen by remember{mutableStateOf<String?>(null)};var edit by remember{mutableStateOf(false)}
  var offerId by remember{mutableStateOf(UUID.randomUUID().toString())};var revision by remember{mutableIntStateOf(0)}
  var name by remember{mutableStateOf("")};var kind by remember{mutableStateOf("formula")}
  var selected by remember{mutableStateOf<Map<String,Pair<String,String>>>(emptyMap())}
  var received by remember{mutableStateOf("")};var method by remember{mutableStateOf("cash")}
  var pendingId by remember{mutableStateOf<String?>(null)}
  fun call(body:JSONObject){busy=true;error="";scope.launch{try{offers=rows(latest(body).optJSONArray("offers"));loaded=true;edit=false}catch(e:CancellationException){throw e}catch(_:Exception){error="Opération non confirmée. Actualisez les offres."}finally{busy=false}}}
  fun open(v:JSONObject?){offerId=v?.optString("offer")?:UUID.randomUUID().toString();revision=v?.optInt("revision")?:0;name=v?.optString("label").orEmpty();kind=v?.optString("kind")?:"formula";selected=rows(v?.optJSONArray("lines")).associate{it.optString("item") to (it.optString("qty") to it.optString("net_price"))};edit=true}
  LaunchedEffect(confirmedEvent){if(confirmedEvent!=null&&confirmedEvent==pendingId){pendingId=null;received="";chosen=null}}
  OutlinedButton({call(obj("action" to "offers"))},enabled=enabled&&!busy){Text("Actualiser les offres")}
  CommercialError(error)
  if(loaded){
   if(owner)TextButton({open(null)},enabled=enabled&&!busy){Text("Créer une offre")}
   offers.forEach{v->
    val id=v.optString("offer");val active=v.optBoolean("active")
    key(id,v.optInt("revision")){
     GrilladRecord{
      Text(v.optString("label")+" · "+when(v.optString("kind")){"gift"->"Gratuité";"discount"->"Remise";else->"Formule"},style=MaterialTheme.typography.titleMedium)
      Text("Catalogue : "+commercialAmount(v,"gross_total")+" · Net : "+commercialAmount(v,"net_total"))
      rows(v.optJSONArray("lines")).forEach{l->Text((items.firstOrNull{it.optString("id")==l.optString("item")}?.optString("name")?:l.optString("item").take(8))+" × "+l.optString("qty")+" · "+commercialAmount(l,"net_price")+"/unité")}
      if(!active)Text("Désactivée")
      if(owner){
       TextButton({open(v)},enabled=enabled&&!busy){Text("Modifier")}
       if(active)TextButton({call(obj("action" to "offers","offer" to id,"revision" to v.optInt("revision"),"rule" to obj("label" to v.optString("label"),"kind" to v.optString("kind"),"active" to false,"lines" to v.optJSONArray("lines"))))},enabled=enabled&&!busy){Text("Désactiver")}
      }
      if(active&&canSell)TextButton({chosen=id;received="";pendingId=null},enabled=enabled&&!busy){Text("Encaisser cette offre")}
      if(active&&chosen==id&&canSell){
       CommercialNumber(received,{received=it},"Net reçu (FCFA)",enabled)
       GrilladTenderChoice(method,enabled){method=it}
       Button({val event=UUID.randomUUID().toString();pendingId=event;submit(event,obj("offer" to id,"revision" to v.optInt("revision"),"received" to received.toLong(),"method" to method))},enabled=enabled&&!busy&&received.toLongOrNull()==v.optLong("net_total")&&v.optLong("net_total")>0,modifier=Modifier.testTag("grillad.offer.sell")){Text("Confirmer la vente")}
      }
     }
    }
   }
   if(owner&&edit){
    GrilladRecord{
     OutlinedTextField(name,{name=it},label={Text("Nom commercial")},modifier=Modifier.fillMaxWidth())
     Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){listOf("formula" to "Formule","gift" to "Gratuité","discount" to "Remise").forEach{(k,l)->FilterChip(kind==k,{kind=k},label={Text(l)})}}
     Text("Sélectionnez les articles et leur prix net unitaire. Zéro = offert dans une vente payante.")
     items.forEach{x->val id=x.optString("id");val line=selected[id];key(id){
      Row{Checkbox(line!=null,{checked->selected=if(checked)selected+(id to ("1" to x.optString("price"))) else selected-id});Text(x.optString("name")+" · "+x.optString("price")+" F",modifier=Modifier.padding(top=12.dp))}
      if(line!=null){CommercialNumber(line.first,{selected=selected+(id to (it to line.second))},"Quantité");CommercialNumber(line.second,{selected=selected+(id to (line.first to it))},"Prix net unitaire (FCFA)")}
     }}
     val valid=selected.size in 1..20&&selected.all{(id,l)->l.first.toIntOrNull()?.let{it in 1..1000}==true&&commercialMoney(l.second)?.let{it<=(items.firstOrNull{v->v.optString("id")==id}?.optLong("price")?:-1L)}==true}
     val net=if(valid)selected.values.sumOf{it.first.toLong()*it.second.toLong()} else 0L
     val gross=if(valid)selected.entries.sumOf{(id,l)->l.first.toLong()*(items.first{it.optString("id")==id}.optLong("price"))} else 0L
     Text("Total catalogue : "+gross+" F · Total net : "+net+" F")
     Button({val lines=JSONArray(selected.map{(id,l)->obj("item" to id,"qty" to l.first.toLong(),"catalog_price" to items.first{it.optString("id")==id}.optLong("price"),"net_price" to l.second.toLong())});call(obj("action" to "offers","offer" to offerId,"revision" to revision,"rule" to obj("label" to name.trim(),"kind" to kind,"active" to true,"lines" to lines)))},enabled=enabled&&!busy&&valid&&net in 1L..1000000000L&&name.trim().length in 1..120&&when(kind){"formula"->selected.size>=2;"gift"->selected.values.any{it.second.toLongOrNull()==0L};else->net<gross&&selected.values.none{it.second.toLongOrNull()==0L}},modifier=Modifier.fillMaxWidth()){Text("Enregistrer l’offre")}
     TextButton({edit=false}){Text("Annuler")}
    }
   }
  }
 }
}

@Composable internal fun GrilladRosterPanel(role:String,user:String,data:JSONObject,enabled:Boolean,request:suspend(JSONObject)->JSONObject){
 var expanded by remember{mutableStateOf(false)}
 GrilladActionPanel("Planning de présence",expanded,{expanded=!expanded},enabled=enabled){
  val staff=if(role=="owner"||role=="manager")commercialTeam(data) else listOf(obj("id" to user,"name" to "Mon planning"))
  if(staff.isEmpty()){Text("Aucun collaborateur autorisé.");return@GrilladActionPanel}
  var employee by remember{mutableStateOf(staff.first().optString("id"))}
  var month by remember{mutableStateOf(YearMonth.from(commercialToday()))}
  Row(Modifier.horizontalScroll(rememberScrollState())){staff.forEach{e->FilterChip(employee==e.optString("id"),{employee=e.optString("id")},label={Text(commercialEmployeeLabel(e))})}}
  Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){TextButton({month=month.minusMonths(1)}){Text("‹")};Text(month.toString());TextButton({month=month.plusMonths(1)}){Text("›")}}
  key(employee,month){
   val scope=rememberCoroutineScope();val latest by rememberUpdatedState(request)
   var busy by remember{mutableStateOf(false)};var err by remember{mutableStateOf("")};var report by remember{mutableStateOf<JSONObject?>(null)}
   var states by remember{mutableStateOf<Map<String,String>>(emptyMap())};var times by remember{mutableStateOf<Map<String,Pair<Int,Int>>>(emptyMap())}
   var start by remember{mutableStateOf("10:00")};var end by remember{mutableStateOf("22:00")}
   fun minute(x:String):Int?=runCatching{java.time.LocalTime.parse(x).let{it.hour*60+it.minute}}.getOrNull()
   fun receive(v:JSONObject){report=v;val entries=rows(v.optJSONArray("days"));states=entries.associate{it.optString("day") to it.optString("state")};times=entries.filter{it.optString("state")=="work"}.associate{it.optString("day") to (it.optInt("start_minute") to it.optInt("end_minute"))}}
   fun invoke(body:JSONObject){busy=true;err="";scope.launch{try{receive(latest(body))}catch(e:CancellationException){throw e}catch(_:Exception){report=null;err="Planning non confirmé. Actualisez."}finally{busy=false}}}
   fun base()=obj("action" to "roster","employee" to employee,"month" to month.atDay(1).toString())
   Button({invoke(base())},enabled=enabled&&!busy){Text("Charger le planning")}
   CommercialError(err)
   report?.let{v->
    if(v.optBoolean("goal_synchronized"))Text("Objectif mensuel synchronisé pour les jours à venir.")
    if(role=="owner"){
     OutlinedTextField(start,{start=it},label={Text("Début HH:mm")},singleLine=true);OutlinedTextField(end,{end=it},label={Text("Fin HH:mm (lendemain si nécessaire)")},singleLine=true)
    }
    val observed=rows(v.optJSONArray("days")).associateBy{it.optString("day")}
    for(i in 1..month.lengthOfMonth()){
     val d=month.atDay(i);val id=d.toString();val st=states[id]?:if(d<commercialToday())"unplanned" else "rest"
     val canEdit=role=="owner"&&d>=commercialToday()&&enabled&&!busy
     key(id){Text(id+" · "+when(observed[id]?.optString("observed")){"worked"->"Présence confirmée";"pending"->"À venir";"incomplete"->"Pointage incomplet";"absence_to_review"->"Absence à vérifier";"excused"->"Absence autorisée";"rest"->"Repos";else->"Non planifié"})
      if(canEdit){
       Row(Modifier.horizontalScroll(rememberScrollState())){listOf("work" to "Travail","rest" to "Repos","excused" to "Absence autorisée").forEach{(k,label)->FilterChip(st==k,{
        val a=minute(start);val b=minute(end);if(k!="work"||(a!=null&&b!=null&&a!=b)){states=states+(id to k);times=if(k=="work"&&a!=null&&b!=null)times+(id to (a to (if(b<a)b+1440 else b))) else times-id}
       },label={Text(label)})}}
      }
      if(st=="work")times[id]?.let{(a,b)->Text(String.format(java.util.Locale.ROOT,"%02d:%02d – %02d:%02d%s",a/60,a%60,(b%1440)/60,b%60,if(b>=1440)" +1j" else ""))}
     }
    }
    if(role=="owner")Button({
     val days=JSONArray((1..month.lengthOfMonth()).map{i->val d=month.atDay(i);val id=d.toString();val st=states[id]?:if(d<commercialToday())"unplanned" else "rest";val t=if(st=="work")times[id] else null;obj("day" to id,"state" to st,"start_minute" to t?.first,"end_minute" to t?.second)})
     invoke(base().put("revision",v.optInt("revision")).put("days",days))
    },enabled=enabled&&!busy&&month.atEndOfMonth()>=commercialToday()&&states.any{it.value=="work"||it.value=="excused"},modifier=Modifier.fillMaxWidth()){Text("Enregistrer et synchroniser")}
   }
  }
 }
}

@Composable internal fun GrilladEnvelopesPanel(enabled:Boolean,request:suspend(JSONObject)->JSONObject){
 val scope=rememberCoroutineScope();val latest by rememberUpdatedState(request)
 var available by remember{mutableStateOf("")};var personnel by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var result by remember{mutableStateOf<JSONObject?>(null)};var error by remember{mutableStateOf("")}
 GrilladRecord{
  Text("Enveloppes financières",style=MaterialTheme.typography.titleMedium)
  Text("Saisissez les fonds réellement disponibles et la provision personnel à réserver. Aucun transfert d'argent.")
  CommercialNumber(available,{available=it;result=null},"Fonds disponibles vérifiés (FCFA)",enabled&&!busy)
  CommercialNumber(personnel,{personnel=it;result=null},"Provision personnel (FCFA)",enabled&&!busy)
  Button({busy=true;error="";scope.launch{try{result=latest(obj("action" to "envelopes","available" to available.toLong(),"personnel" to personnel.toLong()))}catch(e:CancellationException){throw e}catch(_:Exception){error="Projection indisponible."}finally{busy=false}}},enabled=enabled&&!busy&&commercialMoney(available)!=null&&commercialMoney(personnel)!=null){Text("Calculer les enveloppes")}
  CommercialError(error)
  result?.let{v->if(!v.optBoolean("configured"))Text("Configurez d’abord une politique financière effective.")else{
   GrilladAdaptiveMetrics(listOf("capital" to "Capital d’exploitation","bills" to "Factures","personnel" to "Personnel","owner_draw" to "Promoteur","reinvestment" to "Réinvestissement","reserve" to "Réserve","tax" to "Fiscalité","retained" to "Solde conservé").map{(k,l)->l to commercialAmount(v,k)})
   Text("Besoins non couverts : capital "+commercialAmount(v,"unfunded_capital")+" · factures "+commercialAmount(v,"unfunded_bills")+" · personnel "+commercialAmount(v,"unfunded_personnel"))
  }}
 }
}

@Composable internal fun GrilladPayrollPanel(role:String,user:String,data:JSONObject,enabled:Boolean,request:suspend(JSONObject)->JSONObject){
 var expanded by remember{mutableStateOf(false)}
 GrilladActionPanel("Fixe et primes d’objectifs",expanded,{expanded=!expanded},enabled=enabled){
  val owner=role=="owner";val staff=if(owner)commercialTeam(data)else listOf(obj("id" to user,"name" to "Mes rémunérations"))
  if(staff.isEmpty()){Text("Aucun collaborateur autorisé.");return@GrilladActionPanel}
  val scope=rememberCoroutineScope();val latest by rememberUpdatedState(request)
  var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")}
  var employee by remember{mutableStateOf(staff.first().optString("id"))};var kind by remember{mutableStateOf("fixed")}
  var from by remember{mutableStateOf(commercialToday().minusDays(1).toString())};var to by remember{mutableStateOf(from)}
  var result by remember{mutableStateOf<JSONObject?>(null)};var event by remember{mutableStateOf<String?>(null)}
  var month by remember{mutableStateOf(YearMonth.from(commercialToday()).atDay(1).toString())}
  var pool by remember{mutableStateOf("")};var team by remember{mutableStateOf<Set<String>>(emptySet())};var rev by remember{mutableStateOf<Int?>(null)}
  fun execute(body:JSONObject,receive:(JSONObject)->Unit){busy=true;error="";scope.launch{try{receive(latest(body))}catch(e:CancellationException){throw e}catch(_:Exception){error="Opération non confirmée. Actualisez avant de réessayer."}finally{busy=false}}}
  fun payrollBody()=obj("action" to "payroll_award","employee" to employee,"kind" to kind,"from" to from,"to" to to)
  fun clear(){result=null;event=null}
  if(owner){
   GrilladRecord{
    Text("Prime collective du point",style=MaterialTheme.typography.titleMedium)
    OutlinedTextField(month,{month=it;rev=null},label={Text("Mois AAAA-MM-01")})
    Button({execute(obj("action" to "team_bonus","month" to month)){v->rev=v.optInt("revision");pool=v.optString("pool").takeUnless{it=="null"}.orEmpty();val a=v.optJSONArray("employees");team=if(a==null)emptySet() else (0 until a.length()).map{a.getString(it)}.toSet()}},enabled=enabled&&!busy){Text("Charger la règle")}
    rev?.let{r->
     CommercialNumber(pool,{pool=it},"Prime globale (FCFA)")
     staff.forEach{e->val id=e.optString("id");Row{Checkbox(id in team,{checked->team=if(checked)team+id else team-id});Text(commercialEmployeeLabel(e),Modifier.padding(top=12.dp))}}
     Text("Répartition égale entre les collaborateurs désignés. Solde d’arrondi réparti de façon déterministe.")
     Button({execute(obj("action" to "team_bonus","month" to month,"revision" to r,"pool" to pool.toLong(),"employees" to JSONArray(team.sorted()))){v->rev=v.optInt("revision");clear()}},enabled=enabled&&!busy&&commercialMoney(pool)!=null&&team.isNotEmpty()){Text("Enregistrer la prime collective")}
    }
   }
  }
  GrilladRecord{
   Row(Modifier.horizontalScroll(rememberScrollState())){staff.forEach{e->FilterChip(employee==e.optString("id"),{employee=e.optString("id");clear()},label={Text(commercialEmployeeLabel(e))},enabled=!busy)}}
   Row(Modifier.horizontalScroll(rememberScrollState())){listOf("fixed" to "Fixe","individual_bonus" to "Prime individuelle","collective_bonus" to "Prime collective").forEach{(k,l)->FilterChip(kind==k,{kind=k;clear()},label={Text(l)},enabled=!busy)}}
   OutlinedTextField(from,{from=it;clear()},label={Text("Début de période AAAA-MM-JJ")},enabled=!busy);OutlinedTextField(to,{to=it;clear()},label={Text("Fin de période AAAA-MM-JJ")},enabled=!busy)
   Text("Fixe : jour, semaine lundi–dimanche ou mois selon le contrat. Primes : mois complet. Les absences non régularisées restent à vérifier.")
   Button({clear();execute(payrollBody()){result=it}},enabled=enabled&&!busy){Text("Calculer le montant dû")}
   result?.let{v->
    val state=v.optString("state");Text(when(state){"ready"->"Prêt pour approbation";"approved"->"Montant dû approuvé";"period_open"->"Période non clôturée";"rule_missing"->"Règle manquante";"goal_missing"->"Objectif absent";"services_unconfirmed"->"Services non confirmés";"not_eligible"->"Non éligible";else->"Vérification requise"})
    GrilladOperationAmount("Montant dû",commercialAmount(v,"amount"))
    Text("Aucun paiement automatique ni débit de caisse.")
    if(owner&&state=="ready"&&!v.isNull("amount"))Button({val id=event?:UUID.randomUUID().toString().also{event=it};execute(payrollBody().put("event",id).put("expected",v.optLong("amount"))){result=it}},enabled=enabled&&!busy){Text("Approuver le montant dû")}
   }
   CommercialError(error)
  }
 }
}
