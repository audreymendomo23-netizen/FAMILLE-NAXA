package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID

internal class TenantDossierReadState {
 val rows=mutableStateOf(emptyList<JSONObject>())
 val loaded=mutableStateOf(false)
 val loading=mutableStateOf(false)
 val error=mutableStateOf(false)
}
/** Report form and idempotency token, owned only by the unlocked session. */
internal class TenantMaintenanceDraft {
 val selected=mutableStateOf("")
 val title=mutableStateOf("")
 val description=mutableStateOf("")
 val pending=mutableStateOf("")
 val pendingKey=mutableStateOf("")
 val category=mutableStateOf("")
 val urgency=mutableStateOf("")
 val observed=mutableStateOf("")
 val availability=mutableStateOf("")
}
@Composable internal fun TenantDossiers(api:LoyableAuth,s:NativeSession,locale:String,shared:TenantDossierReadState=remember{TenantDossierReadState()},showMaintenance:Boolean=true,showSummary:Boolean=true,autoLoad:Boolean=true,draft:TenantMaintenanceDraft=remember{TenantMaintenanceDraft()},focusRequest:Pair<String,Int>?=null){
 val t=when(locale){"ar"->listOf("ملفاتي الإيجارية","تحديث ملفاتي","عرض البلاغات","عنوان البلاغ","تفاصيل البلاغ","إرسال البلاغ","مستلم","بانتظار إعادة تفعيل المؤجر","الطلب غير متاح");"en"->listOf("My rental records","Refresh my records","View reports","Report title","Report details","Send report","Received","Awaiting landlord reactivation","Request unavailable");"ff-CM"->listOf("Fiilde am","Hesɗitin fiilde","Hollu humpitooji","Tiitoonde humpito","Cifagol humpito","Neldu humpito","Jaɓaama","Nana sabbii","Heɓotaako");else->listOf("Mes dossiers locatifs","Actualiser mes dossiers","Voir les signalements","Titre du signalement","Détails du signalement","Envoyer le signalement","Reçu","En attente de réactivation du bailleur","Demande indisponible")}
 val scope=rememberCoroutineScope()
 var rows by shared.rows;var reports by remember{mutableStateOf(emptyList<JSONObject>())};var selected by draft.selected;var title by draft.title;var description by draft.description;var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)};var pending by draft.pending;var pendingKey by draft.pendingKey;var category by draft.category;var urgency by draft.urgency;var observed by draft.observed;var availability by draft.availability;var similar by remember{mutableStateOf(emptyList<JSONObject>())}
 suspend fun op(name:String,input:JSONObject=JSONObject())=withContext(Dispatchers.IO){api.property(s,name,input)}
 fun unpack(data:JSONObject):List<JSONObject>{val a=data.getJSONArray("rows");return (0 until a.length()).map{a.getJSONObject(it)}}
 fun run(action:suspend ()->Unit){if(busy)return;busy=true;error=false;scope.launch{try{action()}catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}}}
 var loaded by shared.loaded
 fun refresh(){if(!busy&&!shared.loading.value)run{shared.loading.value=true;try{rows=unpack(op("n5_dossiers"));loaded=true;shared.error.value=false;if(rows.none{it.getString("lease_id")==selected}){selected="";reports=emptyList()}}catch(e:CancellationException){throw e}catch(e:Exception){shared.error.value=true;throw e}finally{shared.loading.value=false}}}
 if(autoLoad)LaunchedEffect(s.access){refresh()}

 if(!showMaintenance){
  TenantHousingCards(shared,locale,Modifier.testTag("living-home-target").livingFocusTarget(setOf("home"),focusRequest))
  if(!shared.error.value) TextButton(enabled=!busy&&!shared.loading.value,onClick={refresh()},modifier=Modifier.heightIn(min=48.dp).testTag("n5-refresh")){Text(t[1])}
  else OutlinedButton(enabled=!busy&&!shared.loading.value,onClick={refresh()},modifier=Modifier.heightIn(min=48.dp).testTag("n5-refresh")){
   Text(when(locale){"en"->"Try again";"ar"->"إعادة المحاولة";"ff-CM"->"Fuɗɗito";else->"Réessayer"})
  }
  return
 }
 LivingSectionTitle(if(showMaintenance&&!showSummary)when(locale){"en"->"Maintenance requests";"ar"->"طلبات الصيانة";"ff-CM"->"Ɗaɓɓitanɗe";else->"Signalements et interventions"} else t[0],modifier=Modifier.testTag(if(showMaintenance&&!showSummary)"living-maintenance-target" else "living-home-target").livingFocusTarget(setOf(if(showMaintenance&&!showSummary)"maintenance" else "home"),focusRequest))
 if(showSummary)TenantDossierSummary(shared,locale)
 Button(enabled=!busy&&!shared.loading.value,onClick={refresh()},modifier=Modifier.fillMaxWidth().testTag("n5-refresh")){Text(t[1])}
 if(showMaintenance&&!shared.error.value){
  LaunchedEffect(rows){if(rows.none{it.optString("lease_id")==selected}){selected="";reports=emptyList()}}
 for(row in rows){val id=row.getString("lease_id");LivingChoice(row.getString("landlord")+" — "+row.getString("unit")+" — "+row.getString("starts_on")+" / "+row.getString("ends_on"),selected==id,!busy,{if(selected!=id){selected=id;reports=emptyList();title="";description="";pending="";pendingKey=""}},Modifier.fillMaxWidth().testTag("n5-lease-"+id))}
 if(selected.isNotEmpty()){
   var reportFormOpen by remember(selected){mutableStateOf(false)}
   var detailsOpen by remember(selected){mutableStateOf(false)}
   var reportsAttempted by remember(selected){mutableStateOf(false)}
   var reportsLoaded by remember(selected){mutableStateOf(false)}
   var reportsError by remember(selected){mutableStateOf(false)}
   var reportSent by remember(selected){mutableStateOf(false)}
   suspend fun readReports(leaseId:String){
    reportsAttempted=true
    reportsError=false
    try{reports=unpack(op("n5_maintenance_list",JSONObject().put("lease_id",leaseId)));reportsLoaded=true}
    catch(e:CancellationException){throw e}
    catch(_:Exception){reportsError=true}
   }
   LaunchedEffect(selected,busy){
    if(!busy&&!reportsAttempted)run{readReports(selected)}
   }
   val composeReportLabel=when(locale){
    "ar"->"الإبلاغ عن مشكلة"
    "en"->"Report a problem"
    "ff-CM"->"Humpito caɗeele"
    else->"Signaler un problème"
   }
   Button(enabled=!busy,onClick={reportFormOpen=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("tenant-report-open")){Text(composeReportLabel)}
   if(reportFormOpen)Dialog(onDismissRequest={if(!busy)reportFormOpen=false},
    properties=DialogProperties(usePlatformDefaultWidth=false,securePolicy=SecureFlagPolicy.SecureOn)){
   Surface(Modifier.fillMaxWidth(.94f).widthIn(max=620.dp).fillMaxHeight(.88f).testTag("tenant-report-form"),shape=MaterialTheme.shapes.large,
    color=MaterialTheme.colorScheme.surface,border=androidx.compose.foundation.BorderStroke(1.dp,MaterialTheme.colorScheme.outlineVariant)){
    Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
     Text(composeReportLabel,style=MaterialTheme.typography.titleLarge,modifier=Modifier.semantics{heading()})
     OutlinedTextField(value=title,onValueChange={title=it.take(120)},enabled=!busy,label={Text(t[3])},modifier=Modifier.fillMaxWidth().testTag("n5-title"))
     OutlinedTextField(value=description,onValueChange={description=it.take(2000)},enabled=!busy,label={Text(t[4])},modifier=Modifier.fillMaxWidth().testTag("n5-description"))
     val optionalLabel=when(locale){
      "ar"->"تفاصيل اختيارية"
      "en"->"Optional details"
      "ff-CM"->"Ɓeyditte"
      else->"Détails facultatifs"
     }
     TextButton(onClick={detailsOpen=!detailsOpen},enabled=!busy,modifier=Modifier.heightIn(min=48.dp).testTag("tenant-report-options")){
      Text((if(detailsOpen)"−  " else "+  ")+optionalLabel)
     }
     androidx.compose.animation.AnimatedVisibility(detailsOpen){
      Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
       OutlinedTextField(value=category,onValueChange={category=it.take(120)},label={Text(if(locale=="en")"Problem category" else "Nature du problème")});Text(if(locale=="en")"Perceived urgency" else "Urgence ressentie");listOf("low","normal","urgent","critical").forEachIndexed{i,u->val label=when(locale){"en"->listOf("Low","Normal","Urgent","Critical")[i];"ar"->listOf("منخفض","عادي","عاجل","حرج")[i];"ff-CM"->u;else->listOf("Faible","Normale","Urgente","Critique")[i]};LivingChoice(label,urgency==u,true,{urgency=u},Modifier.fillMaxWidth())};OutlinedTextField(value=observed,onValueChange={observed=it},label={Text(if(locale=="en")"Observed at (ISO)" else "Constat (ISO)")});OutlinedTextField(value=availability,onValueChange={availability=it.take(500)},label={Text(if(locale=="en")"Access availability" else "Disponibilités d’accès")});TextButton(enabled=!busy&&title.isNotBlank(),onClick={run{similar=unpack(op("n5_maintenance_similar",JSONObject().put("lease_id",selected).put("title",title).put("category",category)))}}){Text(if(locale=="en")"Check similar reports" else "Vérifier les signalements similaires")};similar.forEach{Text(it.optString("title")+" — "+it.optString("state"))}
      }
     }
     Button(enabled=!busy&&title.isNotBlank()&&description.trim().length>=10,onClick={run{reportSent=false;val k=org.json.JSONArray(listOf(selected,title.trim(),description.trim(),category,urgency,observed,availability)).toString();if(pendingKey!=k||pending.isEmpty()){pending=UUID.randomUUID().toString();pendingKey=k};op("n5_maintenance_create",JSONObject().put("event_id",pending).put("lease_id",selected).put("title",title.trim()).put("description",description.trim()).put("category",category).put("perceived_urgency",urgency).put("observed_at",observed).put("access_availability",availability));pending="";pendingKey="";title="";description="";category="";urgency="";observed="";availability="";similar=emptyList();reportSent=true;reportFormOpen=false;readReports(selected)}},modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("n5-send")){Text(t[5])}
     TextButton(enabled=!busy,onClick={reportFormOpen=false},modifier=Modifier.heightIn(min=48.dp)){
      Text(when(locale){"en"->"Close";"ar"->"إغلاق";"ff-CM"->"Uddu";else->"Fermer"})
     }
     if(error)Text(t[8],color=MaterialTheme.colorScheme.error)
    }
   }
   }
   val tracking=when(locale){
    "ar"->listOf("متابعة البلاغات","لا توجد بلاغات","تعذر تحميل البلاغات","إعادة المحاولة","تم إرسال البلاغ")
    "en"->listOf("Track reports","No reports yet","Couldn't load reports","Try again","Report sent")
    "ff-CM"->listOf("Humpitooji","Alaa humpitooji","Heɓotaako","Fuɗɗito","Neldaama")
    else->listOf("Suivi des signalements","Aucun signalement pour le moment","Impossible de charger les signalements","Réessayer","Signalement envoyé")
   }
   if(reportSent)Text(tracking[4],style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.primary)
   LivingSectionTitle(tracking[0],compact=true)
   if(busy&&reportsAttempted&&!reportsLoaded)LivingListSkeleton()
   if(reportsError)Text(tracking[2],style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.error)
   if(reportsLoaded&&!reportsError&&reports.isEmpty())Text(tracking[1],style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
   TextButton(enabled=!busy,onClick={run{readReports(selected)}},modifier=Modifier.heightIn(min=48.dp).testTag("n5-report-refresh")){
    Text(if(reportsError)tracking[3] else t[2])
   }
  for(row in reports){key(row.getString("id")){LivingRecord{Text(row.getString("title"),style=MaterialTheme.typography.titleMedium);Text(row.getString("description"));Text(when(row.getString("state")){"received"->t[6];"awaiting_landlord_reactivation"->t[7];"qualified"->if(locale=="en")"Qualified" else "Qualifié";"clarification_requested"->if(locale=="en")"Clarification requested" else "Précisions demandées";"assigned"->if(locale=="en")"Assigned" else "Affecté";"in_progress"->if(locale=="en")"In progress" else "En cours";"work_completed"->if(locale=="en")"Work completed" else "Intervention terminée";"rework_requested"->if(locale=="en")"Rework requested" else "Reprise demandée";"closed"->if(locale=="en")"Closed" else "Clôturé";else->t[8]},style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.primary);LivingMaintenanceProgress(row.getString("state"),locale);MaintenanceFollowup(api,s,locale,row.getString("id"))}}}
 }
 }
 if(error||shared.error.value)Text(t[8],color=MaterialTheme.colorScheme.error)
}
@Composable private fun TenantHousingCards(shared:TenantDossierReadState,locale:String,modifier:Modifier=Modifier){
 val rows=shared.rows.value
 var selectedId by remember{mutableStateOf("")}
 var showArchive by remember{mutableStateOf(false)}
 val today=LocalDate.now(ZoneId.of("Africa/Douala"))
 val labels=when(locale){
  "en"->listOf("No property linked","Your property will appear here once it is linked to your account.","Properties unavailable","We couldn’t load the properties linked to your account.","Landlord","Lease period")
  "ar"->listOf("لا يوجد مسكن مرتبط","سيظهر مسكنك هنا بعد ربطه بحسابك.","المساكن غير متاحة","تعذر تحميل المساكن المرتبطة بحسابك.","المؤجر","مدة العقد")
  "ff-CM"->listOf("Alaa suudu jokkaaɗo","Suudu maa maa feeñ ɗoo so jokkaama e konte maa.","Suuɗi keɓotaako","Min mbaawaani loowde suuɗi jokkondiraaɗi e konte maa.","Joom suudu","Sahaa konngol")
  else->listOf("Aucun logement associé","Ton logement apparaîtra ici dès qu’il sera associé à ton compte.","Logements indisponibles","Impossible de charger les logements associés à ton compte.","Bailleur","Période du bail")
 }
 Column(Modifier.fillMaxWidth().testTag("tenant-housing-content"),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Column(modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
  if(shared.loading.value&&shared.loaded.value&&!shared.error.value)
   LinearProgressIndicator(Modifier.fillMaxWidth().testTag("tenant-housing-refreshing"))
  when{
   shared.error.value || (shared.loaded.value && rows.isEmpty())->{
    val failed=shared.error.value
    Column(Modifier.fillMaxWidth().testTag(if(failed)"tenant-housing-error" else "tenant-housing-empty")){
     LivingRecord{
      Text(labels[if(failed)2 else 0],style=MaterialTheme.typography.titleMedium)
      Text(labels[if(failed)3 else 1],style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
     }
    }
   }
   !shared.loaded.value->LivingListSkeleton()
   else->{
    @Composable fun HousingCard(row:JSONObject){
    val id=row.getString("lease_id")
    key(id){OutlinedCard(onClick={selectedId=id},modifier=Modifier.fillMaxWidth().heightIn(min=56.dp).testTag("tenant-housing-property")){
     Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
      Text(row.getString("unit"),style=MaterialTheme.typography.titleMedium)
      Text(row.getString("landlord"),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
      TenantLeaseBadge(tenantLeasePhase(row,today),locale)
      leasePeriod(row,locale)?.let{Text(it,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)}
      Text(when(locale){"en"->"View lease details";"ar"->"عرض تفاصيل العقد";"ff-CM"->"Hollu konngol";else->"Voir les détails du bail"},style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.secondary)
     }
    }}
   }
    val sorted=rows.sortedWith(compareBy<JSONObject>{tenantLeasePhase(it,today).ordinal}.thenBy{val date=tenantLeaseDate(it,"starts_on")?.toEpochDay();if(tenantLeasePhase(it,today)==TenantLeasePhase.UPCOMING)date?:Long.MAX_VALUE else date?.let{-it}?:Long.MAX_VALUE})
    val current=sorted.filter{tenantLeasePhase(it,today) in setOf(TenantLeasePhase.ACTIVE,TenantLeasePhase.UPCOMING)}
    val archive=sorted.filter{tenantLeasePhase(it,today) in setOf(TenantLeasePhase.ENDED,TenantLeasePhase.CLOSED)}
    val unknown=sorted.filter{tenantLeasePhase(it,today)==TenantLeasePhase.UNKNOWN}
    val words=when(locale){
     "en"->listOf("Current and upcoming leases","Show previous leases","Hide previous leases","Leases to review")
     "ar"->listOf("العقود الحالية والقادمة","عرض العقود السابقة","إخفاء العقود السابقة","عقود تحتاج إلى مراجعة")
     "ff-CM"->listOf("Konngol jooni e garowol","Hollu konngol ɓennungol","Suuɗu konngol ɓennungol","Konngol ƴeewteteengol")
     else->listOf("Baux actifs et à venir","Voir les anciens baux","Masquer les anciens baux","Baux à vérifier")
    }
    if(current.isNotEmpty()){
     Text(words[0],Modifier.semantics{heading()},style=MaterialTheme.typography.titleSmall)
     current.forEach{HousingCard(it)}
    }
    if(unknown.isNotEmpty()){
     Text(words[3],Modifier.semantics{heading()},style=MaterialTheme.typography.titleSmall)
     unknown.forEach{HousingCard(it)}
    }
    if(archive.isNotEmpty()){
     val onlyArchive=current.isEmpty()&&unknown.isEmpty()
     if(!onlyArchive)TextButton(onClick={showArchive=!showArchive},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("tenant-housing-archive-toggle")){
      Text(words[if(showArchive)2 else 1]+" ("+archive.size+")")
     }
     if(showArchive||onlyArchive)archive.forEach{HousingCard(it)}
    }
   }
  }
  }
 }
 if(!shared.error.value)rows.firstOrNull{selectedId.isNotBlank()&&it.optString("lease_id")==selectedId}?.let{row->
  TenantHomeDetail(row,locale,labels,today){selectedId=""}
 }
}
private enum class TenantLeasePhase { ACTIVE, UPCOMING, ENDED, CLOSED, UNKNOWN }
private fun tenantLeaseDate(row:JSONObject,key:String):LocalDate?=runCatching{LocalDate.parse(row.getString(key))}.getOrNull()
private fun tenantLeasePhase(row:JSONObject,today:LocalDate):TenantLeasePhase{
 val closed=row.opt("closed") as? Boolean ?:return TenantLeasePhase.UNKNOWN
 if(closed)return TenantLeasePhase.CLOSED
 val start=tenantLeaseDate(row,"starts_on")?:return TenantLeasePhase.UNKNOWN
 val end=tenantLeaseDate(row,"ends_on")?:return TenantLeasePhase.UNKNOWN
 if(end.isBefore(start))return TenantLeasePhase.UNKNOWN
 return when{today.isBefore(start)->TenantLeasePhase.UPCOMING;today.isAfter(end)->TenantLeasePhase.ENDED;else->TenantLeasePhase.ACTIVE}
}
private fun leasePeriod(row:JSONObject,locale:String):String?{
 val start=tenantLeaseDate(row,"starts_on")?:return null
 val end=tenantLeaseDate(row,"ends_on")?:return null
 if(end.isBefore(start))return null
 val formatter=DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(Locale.forLanguageTag(locale))
 return start.format(formatter)+" – "+end.format(formatter)
}
@Composable private fun TenantLeaseBadge(phase:TenantLeasePhase,locale:String){
 val names=when(locale){
  "en"->listOf("Active lease","Upcoming lease","Lease ended","Lease closed","Lease status unavailable")
  "ar"->listOf("عقد نشط","عقد قادم","انتهت مدة العقد","عقد مغلق","حالة العقد غير متاحة")
  "ff-CM"->listOf("Konngol jooni","Konngol garowol","Konngol gasii","Konngol udditaama","Ngonka konngol heɓotaako")
  else->listOf("Bail actif","Bail à venir","Bail arrivé à terme","Bail clôturé","Statut du bail indisponible")
 }
 val colors=MaterialTheme.colorScheme
 val background=when(phase){TenantLeasePhase.ACTIVE->colors.primaryContainer;TenantLeasePhase.UPCOMING->colors.secondaryContainer;else->colors.surfaceVariant}
 val foreground=when(phase){TenantLeasePhase.ACTIVE->colors.onPrimaryContainer;TenantLeasePhase.UPCOMING->colors.onSecondaryContainer;else->colors.onSurfaceVariant}
 Surface(shape=MaterialTheme.shapes.small,color=background,contentColor=foreground){
  Text(names[phase.ordinal],Modifier.padding(horizontal=8.dp,vertical=4.dp),style=MaterialTheme.typography.labelMedium)
 }
}
@Composable private fun TenantHomeDetail(row:JSONObject,locale:String,labels:List<String>,today:LocalDate,onClose:()->Unit){
 val words=when(locale){
  "en"->listOf("Back to my home","Monthly rent")
  "ar"->listOf("العودة إلى مسكني","الإيجار الشهري")
  "ff-CM"->listOf("Rutto e suudu am","Njoɓdi lewru")
  else->listOf("Retour à mon logement","Loyer mensuel")
 }
 Dialog(onDismissRequest=onClose,properties=DialogProperties(usePlatformDefaultWidth=false,decorFitsSystemWindows=false,securePolicy=SecureFlagPolicy.SecureOn)){
  Surface(Modifier.fillMaxSize().testTag("tenant-property-detail"),color=MaterialTheme.colorScheme.background){
   Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)){
    TextButton(onClick=onClose,modifier=Modifier.padding(horizontal=12.dp).heightIn(min=48.dp).testTag("tenant-property-detail-back")){Text(words[0])}
    HorizontalDivider()
    Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal=16.dp,vertical=12.dp),
     verticalArrangement=Arrangement.spacedBy(12.dp)){
     Column(Modifier.fillMaxWidth().testTag("tenant-property-lease-overview"),verticalArrangement=Arrangement.spacedBy(6.dp)){
      Text(row.getString("unit"),style=MaterialTheme.typography.headlineSmall,modifier=Modifier.testTag("tenant-property-detail-title").semantics{heading()})
      TenantLeaseBadge(tenantLeasePhase(row,today),locale)
      leasePeriod(row,locale)?.let{period->
       Text(labels[5],style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
       Text(period,style=MaterialTheme.typography.bodyMedium)
      }
      row.optLong("monthly_rent",-1).takeIf{it>=0}?.let{rent->
       Surface(Modifier.fillMaxWidth().testTag("tenant-property-monthly-rent"),shape=MaterialTheme.shapes.medium,
        color=MaterialTheme.colorScheme.primaryContainer,contentColor=MaterialTheme.colorScheme.onPrimaryContainer){
        Column(Modifier.padding(horizontal=12.dp,vertical=8.dp),verticalArrangement=Arrangement.spacedBy(2.dp)){
         Text(words[1],style=MaterialTheme.typography.labelMedium)
         Text(loyableHomeMoney(rent,locale),style=MaterialTheme.typography.titleLarge)
        }
       }
      }
     }
     HorizontalDivider()
     Column(Modifier.fillMaxWidth().testTag("tenant-property-landlord"),verticalArrangement=Arrangement.spacedBy(2.dp)){
      Text(labels[4],style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
      Text(row.getString("landlord"),style=MaterialTheme.typography.bodyLarge)
     }
    }
   }
  }
 }
}
@Composable internal fun TenantDossierSummary(shared:TenantDossierReadState,locale:String){
 val rows=shared.rows.value;val loaded=shared.loaded.value;val error=shared.error.value;val busy=shared.loading.value
 Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.secondaryContainer){
  Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(when(locale){"en"->"Rental records";"ar"->"الملفات الإيجارية";"ff-CM"->"Fiilde am";else->"Dossiers accessibles"},style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.onSecondaryContainer)
   if(busy&&!loaded)LivingSkeletonBlock(Modifier.fillMaxWidth(.4f).height(40.dp)) else Text(if(loaded&&!error)rows.size.toString() else "—",style=MaterialTheme.typography.headlineSmall,color=MaterialTheme.colorScheme.onSecondaryContainer)
   if(error)Text(when(locale){"en"->"Information unavailable";"ar"->"المعلومات غير متاحة";"ff-CM"->"Heɓotaako";else->"Informations indisponibles"},style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSecondaryContainer)
   else if(!loaded)Text(when(locale){"en"->if(busy)"Loading…" else "Not loaded yet";"ar"->if(busy)"جار التحميل…" else "لم يتم التحميل بعد";"ff-CM"->if(busy)"Nana loowa…" else "Heɓotaako";else->if(busy)"Chargement…" else "Non chargé"},style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSecondaryContainer)
   if(loaded&&!error&&rows.isEmpty())Text(when(locale){"en"->"No rental record";"ar"->"لا توجد ملفات إيجارية";"ff-CM"->"Alaa fiilde";else->"Aucun dossier locatif"})
  }
 }

}
