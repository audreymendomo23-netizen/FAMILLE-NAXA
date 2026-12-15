package cm.naxa.grillad

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.testTag
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import org.json.JSONObject
import org.json.JSONArray
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException

private fun entrepreneurAmount(value:JSONObject?,key:String):String =
 value?.takeUnless{it.isNull(key)}?.optString(key)?.takeIf{it.isNotBlank()}?.let{"$it F"}?:"—"

@Composable internal fun GrilladEntrepreneurPanel(role:String,user:String,data:JSONObject,enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 var targetsOpen by remember{mutableStateOf(false)}
 var financeOpen by remember{mutableStateOf(false)}
 var compensationOpen by remember{mutableStateOf(false)}
 GrilladSectionTitle(tr("Pilotage entrepreneurial"),compact=true)
 GrilladActionPanel(tr(if(role=="seller")"Mes objectifs mensuels" else "Objectifs mensuels et performance"),targetsOpen,{targetsOpen=!targetsOpen},enabled=enabled){
  GrilladMonthlyPerformance(role,user,data,enabled,tr,request)
 }
 if(role=="owner")GrilladActionPanel(tr("Politique financière"),financeOpen,{financeOpen=!financeOpen},enabled=enabled){
  GrilladFinancialPolicyEditor(enabled,tr,request)
  GrilladEnvelopesPanel(enabled,request)
 }
 if(role in listOf("owner","manager","seller"))GrilladActionPanel(tr(if(role=="owner")"Rémunérations et commissions" else "Mes conditions de rémunération"),compensationOpen,{compensationOpen=!compensationOpen},enabled=enabled){
  GrilladCompensationEditor(role,user,data,enabled,tr,request)
  GrilladCommissionStatementPanel(enabled,request)
 }
 GrilladRosterPanel(role,user,data,enabled,request)
 GrilladPayrollPanel(role,user,data,enabled,request)
 if(role=="owner"&&data.optJSONObject("pilotage")?.optBoolean("network_allowed")==true){
  GrilladNetworkGoalsPanel(enabled,request)
 }
}

@Composable private fun GrilladMonthlyPerformance(role:String,user:String,data:JSONObject,enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 val owner=role=="owner"
 val subjects=if(role=="seller")listOf(user to tr("Mes performances")) else listOf("site" to tr("Point actif"))+rows(data.optJSONObject("pilotage")?.optJSONArray("team")).filter{it.optString("role")=="seller"}.map{it.optString("id") to (tr("Vendeur")+" "+it.optString("id").take(8))}.distinctBy{it.first}
 var subject by remember(role,user){mutableStateOf(subjects.first().first)}
 var month by remember{mutableStateOf(YearMonth.now(ZoneId.of("Africa/Douala")))}
 val scope=rememberCoroutineScope()
 val latestRequest by rememberUpdatedState(request)
 var busy by remember(subject,month){mutableStateOf(false)}
 var report by remember(subject,month){mutableStateOf<JSONObject?>(null)}
 var comparison by remember(subject,month){mutableStateOf<JSONObject?>(null)}
 var error by remember(subject,month){mutableStateOf("")}
 var amount by remember(subject,month){mutableStateOf("")}
 var reason by remember(subject,month){mutableStateOf("")}
 var days by remember(subject,month){mutableStateOf<Set<LocalDate>>(emptySet())}
 fun receive(x:JSONObject){
  check(x.optString("subject")==subject&&x.optString("month")==month.atDay(1).toString()&&x.optInt("revision",-1)>=0)
  report=x;amount=if(x.isNull("amount"))"" else x.optString("amount")
  val a=x.optJSONArray("work_days")
  days=if(a==null)emptySet() else (0 until a.length()).mapNotNull{i->runCatching{LocalDate.parse(a.getString(i))}.getOrNull()}.filter{YearMonth.from(it)==month}.toSet()
 }
 fun refresh(){
  if(busy||!enabled||subjects.none{it.first==subject})return
  busy=true;error="";report=null;comparison=null
  scope.launch{
   try{
    receive(latestRequest(obj("action" to "monthly_goal","subject" to subject,"month" to month.atDay(1).toString())))
    val previous=month.minusMonths(1)
    comparison=try{latestRequest(obj("action" to "monthly_goal","subject" to subject,"month" to previous.atDay(1).toString())).takeIf{it.optString("subject")==subject&&it.optString("month")==previous.atDay(1).toString()}}catch(e:CancellationException){throw e}catch(_:Exception){null}
   }catch(e:CancellationException){throw e}catch(_:Exception){error=tr("Pilotage non disponible ou accès refusé.")}finally{busy=false}
  }
 }
 GrilladRecord{
  if(subjects.size>1)Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
   subjects.forEach{(id,label)->FilterChip(selected=subject==id,onClick={subject=id},enabled=enabled&&!busy,label={Text(label)})}
  }
  Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){
   TextButton({month=month.minusMonths(1)},enabled=!busy){Text("‹")}
   Text(month.toString(),style=MaterialTheme.typography.titleLarge)
   TextButton({month=month.plusMonths(1)},enabled=!busy){Text("›")}
  }
  Button(::refresh,enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.performance.load")){Text(tr(if(busy)"Chargement" else "Actualiser"))}
  if(error.isNotBlank())GrilladStatusBanner(error,warning=true)
  report?.let{r->
   val today=r.optString("service_day")
   val entries=rows(r.optJSONArray("days"))
   val current=entries.firstOrNull{it.optString("day")==today}
   val opening=r.optJSONObject("opening")
   val hasOpeningContract=r.has("today_target_frozen")
   val targetKey=if(hasOpeningContract)"today_target_frozen" else "today_target_indicative"
   val target=r.optString(targetKey).toLongOrNull()
   val actual=current?.optString("actual")?.toLongOrNull()
   val goal=r.optString("amount").toLongOrNull()
   val cumulative=r.optString("confirmed_actual").toLongOrNull()
   GrilladOperationAmount(tr("Objectif mensuel"),entrepreneurAmount(r,"amount"))
   if(goal!=null&&cumulative!=null)GrilladObjectiveRing(cumulative,goal,tr)
   GrilladAdaptiveMetrics(listOf(tr("Réalisé du mois") to entrepreneurAmount(r,"confirmed_actual"),tr("Reste du mois") to entrepreneurAmount(r,"remaining"),tr(if(hasOpeningContract)"Cible figée du jour" else "Cible indicative du jour") to entrepreneurAmount(r,targetKey),tr("Réalisé du jour") to entrepreneurAmount(current,"actual"),tr("Reste du jour") to (if(target==null||actual==null)"—" else "${(target-actual).coerceAtLeast(0)} F"),tr("Prochaine cible indicative") to entrepreneurAmount(r,"next_target_indicative")))
   Text(tr("Jours de travail restants")+" : "+r.optInt("next_working_days"))
   if(!r.optBoolean("past_services_confirmed"))GrilladStatusBanner(tr("Données provisoires : services non clôturés ou incomplets."),warning=true)
   if(hasOpeningContract&&opening?.optString("state")!="frozen")GrilladStatusBanner(tr(if(opening?.optString("state")=="rest_day")"Jour non travaillé : aucune cible." else "Cible d’ouverture non confirmée."),warning=opening?.optString("state")!="rest_day")
   Text(tr("Projection uniquement : les objectifs historiques ne sont pas réécrits."),style=MaterialTheme.typography.bodySmall)
   GrilladSectionTitle(tr("Évolution quotidienne"),compact=true)
   entries.filter{it.optString("day")<=today}.forEach{e->
    GrilladSecondaryRow("Rapports",e.optString("day"),entrepreneurAmount(e,"actual")+" · "+tr(if(e.optBoolean("closed"))"Service clôturé" else "Provisoire")+(e.optJSONObject("opening")?.let{g->" · "+tr("Cible figée du jour")+" : "+entrepreneurAmount(g,"target")} ?: ""))
   }
   val completed=entries.filter{it.optBoolean("closed")&&it.optString("actual").toLongOrNull()!=null}
   if(completed.size>=7){
    val ordered=completed.sortedBy{it.optString("day")}
    val best=ordered.maxByOrNull{it.optLong("actual")}
    best?.let{GrilladInfoCard(tr("Meilleur jour observé"),it.optString("day")+" · "+entrepreneurAmount(it,"actual"),Modifier.fillMaxWidth())}
   }
   // Compare only two complete seven-calendar-day windows within the selected month.
   val closedByDate=completed.associateBy{it.optString("day")}
   val end=runCatching{LocalDate.parse(today).minusDays(1)}.getOrNull()
   if(end!=null){
    fun window(last:LocalDate):Long?{val values=(0L..6L).map{closedByDate[last.minusDays(it).toString()]?.optString("actual")?.toLongOrNull()};return if(values.any{it==null})null else values.filterNotNull().sum()}
    grilladPeriodVariation(window(end),window(end.minusDays(7)))?.let{(delta,rate)->GrilladInfoCard(tr("Comparaison des deux dernières semaines"),"${if(delta>0)"+" else ""}$delta F"+(rate?.let{" · "+String.format(java.util.Locale.ROOT,"%.1f %%",it)}?:""),Modifier.fillMaxWidth())}
   }
   // Month-to-month comparison requires complete periods, never a full month versus a partial month.
   comparison?.let{p->
    fun completeMonth(x:JSONObject):Long?{val a=rows(x.optJSONArray("days"));return if(a.isNotEmpty()&&a.all{it.optBoolean("closed")})x.optString("confirmed_actual").toLongOrNull() else null}
    grilladPeriodVariation(completeMonth(r),completeMonth(p))?.let{(delta,rate)->GrilladInfoCard(tr("Comparaison mensuelle"),"${if(delta>0)"+" else ""}$delta F"+(rate?.let{" · "+String.format(java.util.Locale.ROOT,"%.1f %%",it)}?:""),Modifier.fillMaxWidth())}
   }
   if(owner){
    GrilladSectionTitle(tr("Configurer l’objectif et les jours travaillés"),compact=true)
    OutlinedTextField(amount,{amount=it},label={Text(tr("Objectif mensuel FCFA"))},modifier=Modifier.fillMaxWidth(),enabled=enabled&&!busy,keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(keyboardType=androidx.compose.ui.text.input.KeyboardType.Number))
    Text(tr("Sélectionnez les jours réellement travaillés."))
    val calendar=(1..month.lengthOfMonth()).map{month.atDay(it)}
    calendar.chunked(7).forEach{week->Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(4.dp)){
     week.forEach{d->FilterChip(selected=d in days,onClick={days=if(d in days)days-d else days+d},enabled=enabled&&!busy,label={Text(d.dayOfMonth.toString())})}
    }}
    Text(tr("Jours travaillés")+" : "+days.size)
    OutlinedTextField(reason,{reason=it},label={Text(tr("Motif"))},modifier=Modifier.fillMaxWidth(),enabled=enabled&&!busy)
    Button({
     val revision=r.optInt("revision",-1);val sum=amount.toLongOrNull()
     if(revision<0||sum==null)return@Button
     busy=true;error=""
     scope.launch{
      try{receive(latestRequest(obj("action" to "monthly_goal","subject" to subject,"month" to month.atDay(1).toString(),"revision" to revision,"amount" to sum,"work_days" to JSONArray(days.sorted().map{it.toString()}),"reason" to reason.trim())));reason=""}
      catch(e:CancellationException){throw e}catch(_:Exception){report=null;error=tr("Modification non confirmée. Actualisez avant de réessayer.")}finally{busy=false}
     }
    },enabled=enabled&&!busy&&amount.toLongOrNull()?.let{it in 0L..1000000000L}==true&&days.isNotEmpty()&&reason.trim().length in 1..300,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.performance.save")){Text(tr("Enregistrer l’objectif mensuel"))}
   }
  }
 }
}

@Composable private fun GrilladCommissionStatementPanel(enabled:Boolean,request:suspend(JSONObject)->JSONObject){
 val scope=rememberCoroutineScope();val latest by rememberUpdatedState(request)
 val now=LocalDate.now(ZoneId.of("Africa/Douala"))
 var busy by remember{mutableStateOf(false)}
 var result by remember{mutableStateOf<JSONObject?>(null)}
 var failed by remember{mutableStateOf(false)}
 GrilladRecord{
  Text("Journal des commissions · mois en cours",style=MaterialTheme.typography.titleMedium)
  OutlinedButton({busy=true;failed=false;result=null;scope.launch{try{val v=latest(obj("action" to "commission_statement","from" to now.withDayOfMonth(1).toString(),"to" to now.toString()));check(v.optString("basis")=="sale_date_and_documentary_commissions");result=v}catch(e:CancellationException){throw e}catch(_:Exception){failed=true}finally{busy=false}}},enabled=enabled&&!busy){Text("Actualiser le journal")}
  if(failed)GrilladStatusBanner("Journal indisponible ou accès refusé.",warning=true)
  result?.let{v->
   GrilladAdaptiveMetrics(listOf("CA confirmé" to entrepreneurAmount(v,"confirmed_ca"),"Commissions nettes enregistrées" to entrepreneurAmount(v,"commission_journal_net"),"Montants dus approuvés" to entrepreneurAmount(v,"due_approved"),"Règlements déclarés" to entrepreneurAmount(v,"payment_declared"),"Paiements vérifiés" to entrepreneurAmount(v,"payment_verified")))
   Text("Ventes sans commission confirmée : "+v.optLong("unconfirmed_lines"))
   if(v.optLong("review_required_lines")>0)GrilladStatusBanner("Écritures à régulariser : "+v.optLong("review_required_lines"),warning=true)
   Text("Journal documentaire uniquement : un règlement déclaré ne constitue pas un paiement vérifié. Le fixe et les primes ne sont pas inclus.",style=MaterialTheme.typography.bodySmall)
  }
 }
}

@Composable private fun GrilladNetworkGoalsPanel(enabled:Boolean,request:suspend(JSONObject)->JSONObject){
 val scope=rememberCoroutineScope();val latest by rememberUpdatedState(request)
 val month=YearMonth.now(ZoneId.of("Africa/Douala")).atDay(1).toString()
 var busy by remember{mutableStateOf(false)}
 var result by remember{mutableStateOf<JSONObject?>(null)}
 var failed by remember{mutableStateOf(false)}
 GrilladRecord{
  Text("Consolidation des objectifs par point",style=MaterialTheme.typography.titleMedium)
  OutlinedButton({busy=true;failed=false;result=null;scope.launch{try{val v=latest(obj("action" to "network_monthly_goals","month" to month));check(v.optString("basis")=="explicit_authorized_site_targets_only");result=v}catch(e:CancellationException){throw e}catch(_:Exception){failed=true}finally{busy=false}}},enabled=enabled&&!busy){Text("Actualiser le réseau")}
  if(failed)GrilladStatusBanner("Consolidation indisponible ou non autorisée.",warning=true)
  result?.let{v->
   GrilladAdaptiveMetrics(listOf("Objectifs des points" to entrepreneurAmount(v,"sum_site_targets"),"Réalisé des points" to entrepreneurAmount(v,"sum_site_actuals"),"Reste" to entrepreneurAmount(v,"remaining")))
   Text("Périmètre autorisé : "+v.optInt("authorized_sites")+" point(s)")
   if(!v.optBoolean("site_targets_complete")||!v.optBoolean("actuals_complete"))GrilladStatusBanner("Données incomplètes : total non calculable.",warning=true)
   rows(v.optJSONArray("sites")).forEach{x->Text(x.optString("site").take(8)+" · Objectif "+entrepreneurAmount(x,"amount")+" · Réalisé "+entrepreneurAmount(x,"actual"))}
   Text("Les objectifs individuels ne s'additionnent pas une seconde fois aux objectifs des points.",style=MaterialTheme.typography.bodySmall)
  }
 }
}
