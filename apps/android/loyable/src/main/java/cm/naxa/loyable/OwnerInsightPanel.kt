package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.runtime.*
import kotlinx.coroutines.*
import org.json.JSONObject
import java.time.YearMonth
import java.time.ZoneId
internal fun ownerQuestionTopic(question:String):String {
 if(question.length>240)return "unknown"
 val q=java.text.Normalizer.normalize(question.lowercase(java.util.Locale.ROOT),java.text.Normalizer.Form.NFD).replace(Regex("[\\u0300-\\u036f\\u064b-\\u065f\\u0670]"),"").replace(Regex("[أإآ]"),"ا")
 if(listOf("invente","confirme","effectue","supprime","execute","create payment","record payment","pay rent","invent","make payment","confirm payment","delete","ادفع","احذف","اكد").any{q.contains(it)})return "unknown"
 return listOf(
 "overdue" to listOf("impay","retard","overdue","arrear","متاخر","ɓooy"),
 "vacancy" to listOf("vacan","occup","شاغ","مشغ","neɗɗo alaa","kuutoraaɗ"),
 "expenses" to listOf("depens","charge","expense","نفق","kuutorgol ceede"),
 "leases" to listOf("bail","lease","عقد","عقود","konngol"),
 "forecast" to listOf("prev","forecast","prochain","next","توقع","القادم","lewru arooru"),
 "compare" to listOf("compar","evol","تطور","مقارن","yerondir","seertugol"),
 "margin" to listOf("marge","margin","rentabil","profit","هامش","ربح","keɓal miijo"),
 "rent" to listOf("loyer","rent","ايجار","yoɓde cuudi")
 ).firstOrNull{(_,keys)->keys.any{q.contains(it)}}?.first?:"unknown"
}
internal fun validatedOwnerReport(r:JSONObject,month:String):JSONObject {
 require(r.optString("month")==month&&r.optString("as_of").matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}"))&&r.optString("method")=="due_cohort_not_cashflow"&&r.opt("no_dues") is Boolean)
 val keys=listOf("expected","allocated","overdue","expenses","indicative_margin","units","occupied","vacant","expiring_30d","next_month_contractual")
 val v=keys.associateWith{k->val raw=r.get(k);require(raw is Number||raw is String);val str=raw.toString();require(str.matches(Regex("-?[0-9]+")));str.toLong().also{require(it in -9007199254740991L..9007199254740991L);require(k=="indicative_margin"||it>=0)}}
 require(v.getValue("occupied")+v.getValue("vacant")==v.getValue("units")&&v.getValue("allocated")-v.getValue("expenses")==v.getValue("indicative_margin")&&v.getValue("overdue")<=v.getValue("expected")&&r.getBoolean("no_dues")== (v.getValue("expected")==0L))
 return r
}
@Composable internal fun OwnerInsightPanel(api:LoyableAuth,s:NativeSession,locale:String){
 if(s.role!="owner")return
 fun t(fr:String,en:String,ar:String,ff:String=fr)=when(locale){"en"->en;"ar"->ar;"ff-CM"->ff;else->fr}
 val numbers=remember(locale){java.text.NumberFormat.getIntegerInstance(java.util.Locale.forLanguageTag(locale))}
 fun money(value:Long)=numbers.format(value)+" FCFA"
 val scope=rememberCoroutineScope();var month by remember{mutableStateOf(YearMonth.now(ZoneId.of("Africa/Douala")).toString())};var result by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 var sites by remember{mutableStateOf(emptyList<JSONObject>())};var site by remember{mutableStateOf("")};var previous by remember{mutableStateOf<JSONObject?>(null)};var question by remember{mutableStateOf("")};var answer by remember{mutableStateOf("")}
 LaunchedEffect(Unit){try{val list=withContext(Dispatchers.IO){api.transverse(s,"n6_owner_insights",JSONObject().put("mode","sites")).getJSONArray("sites")};sites=(0 until list.length()).map{list.getJSONObject(it)}}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Sites indisponibles.","Sites unavailable.","المواقع غير متاحة","Nokkuuji keɓaaka.")}}
 var showSites by remember{mutableStateOf(false)}
 val allSites=t("Tous les sites","All sites","جميع المواقع","Nokkuuji fuu")
 val activeSite=sites.firstOrNull{it.optString("id")==site}?.optString("name")?:allSites
 fun selectSite(id:String){
  showSites=false
  if(site!=id){site=id;result=null;previous=null;answer=""}
 }
 Box(Modifier.fillMaxWidth()){
  OutlinedButton(onClick={showSites=true},enabled=!busy&&sites.isNotEmpty(),modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-insights-site-picker")){Text(activeSite)}
  DropdownMenu(expanded=showSites,onDismissRequest={showSites=false}){
   DropdownMenuItem(text={Text(allSites+if(site.isEmpty())" ✓" else "")},onClick={selectSite("")})
   sites.forEach{x->
    val id=x.getString("id")
    DropdownMenuItem(text={Text(x.getString("name")+if(site==id)" ✓" else "")},onClick={selectSite(id)})
   }
  }
 }
 OutlinedTextField(month,{month=it.take(7);result=null;previous=null;answer=""},enabled=!busy,singleLine=true,label={Text(t("Mois (AAAA-MM)","Month (YYYY-MM)","الشهر","Lewru (YYYY-MM)"))},modifier=Modifier.fillMaxWidth())
 Button(enabled=!busy&&month.matches(Regex("[0-9]{4}-(0[1-9]|1[0-2])")),onClick={busy=true;msg="";result=null;scope.launch{try{val pair=withContext(Dispatchers.IO){val input:(String)->JSONObject={m->JSONObject().put("month",m).also{if(site.isNotBlank())it.put("site_id",site)}};api.transverse(s,"n6_owner_insights",input(month)) to api.transverse(s,"n6_owner_insights",input(YearMonth.parse(month).minusMonths(1).toString()))};val checked=validatedOwnerReport(pair.first,month);val prior=validatedOwnerReport(pair.second,YearMonth.parse(month).minusMonths(1).toString());result=checked;previous=prior;answer=""}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Analyse indisponible.","Analysis unavailable.","التحليل غير متاح","Ƴeewtagol heɓaaka.")}finally{busy=false}}}){Text(t("Analyser","Analyze","تحليل","Ƴeewto"))}
 if(busy&&result==null)LinearProgressIndicator(Modifier.fillMaxWidth().testTag("owner-insights-loading"))
 result?.let{r->
  Surface(Modifier.fillMaxWidth().testTag("owner-insights-summary"),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.surfaceContainerLow){
   Column(Modifier.padding(horizontal=14.dp,vertical=12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text(t("À surveiller","Needs attention","يتطلب المتابعة","Ko ƴeewtetee"),style=MaterialTheme.typography.titleMedium)
    Text(r.getString("month")+" · "+t("Situation au","As of","حتى","Woodi e")+" "+r.getString("as_of"),style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
    val overdue=r.getLong("overdue")
    Text(t("Impayés échus","Overdue balances","المتأخرات","Yoɓde ɓooynde")+" : "+money(overdue),style=MaterialTheme.typography.titleMedium,color=if(overdue>0L)MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface)
    Text(t("Baux expirant sous 30 jours","Leases expiring within 30 days","عقود تنتهي خلال 30 يومًا","Konngoluuji cuudi gasooji e balɗe 30")+" : "+numbers.format(r.getLong("expiring_30d")),style=MaterialTheme.typography.bodyMedium)
   }
  }
  if(r.getBoolean("no_dues"))Text(t("Aucune échéance enregistrée.","No recorded dues.","لا توجد مستحقات مسجلة","Alaa ñalngu yoɓde winnditaangu."),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
  if(r.getLong("units")==0L)Text(t("Aucun logement dans ce périmètre.","No units in this selection.","لا توجد وحدات في هذا النطاق","Alaa cuudi e cuɓal ngal."),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
  LivingReportGauge(t("Loyers imputés sur la période","Allocated rent for the period","الإيجار المخصص للفترة","Njoɓdi winnditaaɗi e lewru"),r.getLong("allocated"),r.getLong("expected"),"FCFA")
  LivingReportGauge(t("Occupation aujourd’hui","Occupancy today","الإشغال اليوم","Cuudi kuutoraaɗi hannde"),r.getLong("occupied"),r.getLong("units"),"")

  Text(t("Détail du mois","Monthly breakdown","تفاصيل الشهر","Cifagol lewru"),style=MaterialTheme.typography.titleMedium)
  listOf(
   "expected" to t("Loyers attendus","Rent due","الإيجار المستحق","Yoɓde cuudi fadduɗe"),
   "allocated" to t("Loyers imputés","Allocated rent","الإيجار المخصص","Yoɓde cuudi winnditaaɗe"),
   "expenses" to t("Dépenses enregistrées","Recorded expenses","النفقات","Kuutorgol ceede winnditaangol"),
   "indicative_margin" to t("Marge indicative (pas la trésorerie)","Indicative margin (not cash flow)","هامش تقديري","Keɓal miijo (wonaa ceede e juuɗe)")
  ).forEach{(key,label)->Text(label+" : "+money(r.getLong(key)),style=MaterialTheme.typography.bodyMedium)}
  Text(t("Occupés / total aujourd’hui","Occupied / total today","المشغول / الإجمالي اليوم","Cuudi kuutoraaɗi / fuu hannde")+" : "+numbers.format(r.getLong("occupied"))+"/"+numbers.format(r.getLong("units")),style=MaterialTheme.typography.bodyMedium)
  r.optJSONObject("advice")?.let{a->if(a.optBoolean("review_arrears"))Text(t("Examiner les impayés.","Review overdue balances.","راجع المتأخرات","Ƴeewto yoɓde ɓooynde."));if(a.optBoolean("review_vacancy"))Text(t("Examiner les logements vacants.","Review vacant units.","راجع الوحدات الشاغرة","Ƴeewto cuudi ɗi neɗɗo alaa."));if(a.optBoolean("review_expiring_leases"))Text(t("Examiner les échéances de bail.","Review upcoming lease expirations.","راجع العقود","Ƴeewto ñalɗi gasirɗi konngoluuji cuudi."));if(a.optBoolean("review_expenses"))Text(t("Examiner les dépenses.","Review expenses.","راجع النفقات","Ƴeewto kuutorgol ceede."))}
  Text(t("Loyers contractuels au début du mois suivant, non garantis","Contractual rent at next month start, not guaranteed","إيجار تعاقدي غير مضمون","Yoɓde cuudi e fuɗɗoode lewru arooru, tabbitinaaka")+" : "+r.optString("next_month_contractual")+" FCFA")
  previous?.let{p->Text(t("Écart des loyers imputés","Allocated rent change","تغير الإيجار المخصص","Seertugol yoɓde cuudi winnditaaɗe")+" : "+(r.optLong("allocated")-p.optLong("allocated"))+" FCFA")}
  OutlinedTextField(question,{question=it.take(240);answer=""},label={Text(t("Votre question","Your question","سؤالك","Naamnal maa"))})
  TextButton(enabled=question.isNotBlank(),onClick={val q=ownerQuestionTopic(question);answer=when{q=="overdue"->t("Impayés : ","Overdue: ","المتأخرات: ","Yoɓde ɓooynde: ")+r.optString("overdue")+" FCFA";q=="vacancy"->t("Vacants : ","Vacant: ","شاغر: ","Cuudi ɗi neɗɗo alaa: ")+r.optString("vacant");q=="expenses"->t("Dépenses : ","Expenses: ","النفقات: ","Kuutorgol ceede: ")+r.optString("expenses")+" FCFA";q=="leases"->t("Baux sous 30 jours : ","Leases within 30 days: ","عقود خلال 30 يوماً: ","Konngoluuji cuudi e balɗe 30: ")+r.optString("expiring_30d");q=="forecast"->t("Contractuel non garanti : ","Contractual, not guaranteed: ","تعاقدي غير مضمون: ","Yoɓde konngol tabbitinaaka: ")+r.optString("next_month_contractual")+" FCFA";q=="compare"->previous?.let{p->t("Écart imputé : ","Allocated change: ","التغير: ","Seertugol winnditaangol: ")+(r.getLong("allocated")-p.getLong("allocated"))+" FCFA"}?:t("Comparatif indisponible.","Comparison unavailable.","المقارنة غير متاحة","Yerondiral heɓaaka.");q=="margin"->t("Marge indicative, pas la trésorerie : ","Indicative margin, not cash flow: ","هامش تقديري وليس التدفق النقدي: ","Keɓal miijo: ")+r.optString("indicative_margin")+" FCFA";q=="rent"->t("Attendu / imputé : ","Expected / allocated: ","المستحق / المخصص: ","Faddugol / winnditaangol: ")+r.optString("expected")+" / "+r.optString("allocated")+" FCFA";else->t("Question non couverte.","Unsupported question.","سؤال غير مدعوم","Naamnal ngal alaa jaabawol.")}}){Text(t("Répondre","Answer","إجابة","Jaabo"))};TextButton(enabled=!busy,onClick={busy=true;answer="";scope.launch{try{val x=withContext(Dispatchers.IO){api.transverse(s,"n6_ai_business_plan",JSONObject().put("month",month).also{if(site.isNotBlank())it.put("site_id",site)})};val labels=mapOf("urgent_maintenance" to t("Vérifier les demandes de maintenance signalées urgentes sur la période","Review maintenance requests reported urgent in the period","راجع طلبات الصيانة العاجلة المسجلة خلال الفترة","Ƴeewto ɗaɓɓitanɗe moƴƴitugol jaawɗe"),"arrears" to t("Examiner les impayés et préparer les relances","Review arrears and prepare reminders","راجع المتأخرات وجهز التذكيرات","Ƴeewto yoɓde ɓooynde"),"negative_margin" to t("Examiner la marge indicative négative, distincte de la trésorerie","Review negative indicative margin, not cash flow","راجع الهامش التقديري السلبي وليس التدفق النقدي","Ƴeewto keɓal miijo"),"leases" to t("Examiner les baux expirant sous 30 jours","Review leases expiring within 30 days","راجع العقود التي تنتهي خلال 30 يوماً","Ƴeewto konngoluuji gasooji"),"quotes" to t("Examiner les devis soumis encore valides","Review valid submitted quotes","راجع عروض الأسعار المقدمة الصالحة","Ƴeewto ɗaɓɓitanɗe coggu"),"vacancy" to t("Examiner les logements vacants avant publication volontaire","Review vacant units before voluntary listing","راجع الوحدات الشاغرة قبل النشر الاختياري","Ƴeewto cuudi ɗi neɗɗo alaa"),"expenses" to t("Contrôler les dépenses supérieures aux loyers imputés","Review expenses exceeding allocated rent","راجع النفقات التي تتجاوز الإيجار المخصص","Ƴeewto kuutorgol ceede"),"collection_decline" to t("Analyser la baisse des loyers imputés par rapport au mois précédent","Review the decline in allocated rent against prior month","حلل انخفاض الإيجار المخصص مقارنة بالشهر السابق","Ƴeewto ustugol yoɓde cuudi"),"maintenance" to t("Examiner les demandes de maintenance enregistrées sur la période","Review maintenance requests recorded in the period","راجع طلبات الصيانة المسجلة خلال الفترة","Ƴeewto ɗaɓɓitanɗe moƴƴitugol"),"marketplace" to t("Vérifier les brouillons d’annonces avant publication volontaire","Review listing drafts before voluntary publication","راجع مسودات الإعلانات قبل النشر الاختياري","Ƴeewto binndanɗe cuudi"),"forecast" to t("Comparer les loyers contractuels non garantis du mois suivant","Compare non-guaranteed contractual rent for next month","قارن الإيجار التعاقدي غير المضمون للشهر القادم","Yerondir yoɓde lewru arooru"),"missing_dues" to t("Vérifier si des échéances doivent être enregistrées pour cette période","Check whether dues need recording for this period","تحقق مما إذا كانت هناك مستحقات يجب تسجيلها","Ƴeewto yoɓde fadduɗe"));val levels=mapOf(3 to t("Urgent","Urgent","عاجل","Jaawɗum"),2 to t("Important","Important","مهم","Mawɗum"),1 to t("À examiner","Review","للمراجعة","Ƴeewto"));val items=x.getJSONArray("items");val source=x.getString("source");require(source in setOf("gemini","deterministic")&&x.getString("period")==month&&items.length()<=12);val rows=(0 until items.length()).map{items.getJSONObject(it)};require(rows.map{it.getString("code")}.distinct().size==rows.size&&rows.all{it.getInt("level") in 1..3}&&rows.zipWithNext().all{(a,b)->a.getInt("level")>=b.getInt("level")});val ordered=rows.map{levels.getValue(it.getInt("level"))+" — "+labels.getValue(it.getString("code"))};answer=(if(source=="gemini")t("Plan métier assisté par IA : ","AI-assisted business plan: ","خطة عمل بمساعدة الذكاء الاصطناعي: ","Feere gollal IA: ") else t("Plan métier : ","Business plan: ","خطة العمل: ","Feere gollal: "))+ordered.joinToString(" • ").ifBlank{t("Aucune priorité détectée.","No priority detected.","لا توجد أولوية","Ardinoore alaa.")}}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Plan indisponible.","Plan unavailable.","الخطة غير متاحة","Feere heɓaaka.")}finally{busy=false}}}){Text(t("Construire mon plan d’action","Build my action plan","إنشاء خطة العمل","Sos feere gollal am"))};if(answer.isNotBlank())Text(answer)
  Text(t("Conseils fondés sur le registre, aucune action automatique.","Ledger-based advice, no automatic action.","نصائح من السجل دون إجراء تلقائي","Waajuuji iwdi e deftere, gollal automatique alaa."))
 }
 if(msg.isNotEmpty())Surface(Modifier.fillMaxWidth().testTag("owner-insights-error").semantics{liveRegion=LiveRegionMode.Polite},shape=MaterialTheme.shapes.medium,color=MaterialTheme.colorScheme.errorContainer,contentColor=MaterialTheme.colorScheme.onErrorContainer){Text(msg,Modifier.padding(horizontal=12.dp,vertical=10.dp),style=MaterialTheme.typography.bodyMedium)}
}
