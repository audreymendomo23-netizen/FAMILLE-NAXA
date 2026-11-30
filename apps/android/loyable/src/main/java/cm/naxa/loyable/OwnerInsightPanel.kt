package cm.naxa.loyable
import androidx.compose.material3.*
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
 val scope=rememberCoroutineScope();var month by remember{mutableStateOf(YearMonth.now(ZoneId.of("Africa/Douala")).toString())};var result by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 var sites by remember{mutableStateOf(emptyList<JSONObject>())};var site by remember{mutableStateOf("")};var previous by remember{mutableStateOf<JSONObject?>(null)};var question by remember{mutableStateOf("")};var answer by remember{mutableStateOf("")}
 LaunchedEffect(Unit){try{val list=withContext(Dispatchers.IO){api.transverse(s,"n6_owner_insights",JSONObject().put("mode","sites")).getJSONArray("sites")};sites=(0 until list.length()).map{list.getJSONObject(it)}}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Sites indisponibles.","Sites unavailable.","المواقع غير متاحة","Nokkuuji keɓaaka.")}}
 TextButton(enabled=!busy,onClick={site="";result=null;previous=null;answer=""}){Text(t("Tous les sites","All sites","جميع المواقع","Nokkuuji fuu")+if(site.isEmpty())" ✓" else "")}
 sites.forEach{x->TextButton(enabled=!busy,onClick={site=x.getString("id");result=null;previous=null;answer=""}){Text(x.getString("name")+if(site==x.getString("id"))" ✓" else "")}}
 OutlinedTextField(month,{month=it.take(7);result=null;previous=null;answer=""},enabled=!busy,label={Text(t("Mois (AAAA-MM)","Month (YYYY-MM)","الشهر","Lewru (YYYY-MM)"))})
 Button(enabled=!busy&&month.matches(Regex("[0-9]{4}-(0[1-9]|1[0-2])")),onClick={busy=true;msg="";result=null;scope.launch{try{val pair=withContext(Dispatchers.IO){val input:(String)->JSONObject={m->JSONObject().put("month",m).also{if(site.isNotBlank())it.put("site_id",site)}};api.transverse(s,"n6_owner_insights",input(month)) to api.transverse(s,"n6_owner_insights",input(YearMonth.parse(month).minusMonths(1).toString()))};val checked=validatedOwnerReport(pair.first,month);val prior=validatedOwnerReport(pair.second,YearMonth.parse(month).minusMonths(1).toString());result=checked;previous=prior;answer=""}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Analyse indisponible.","Analysis unavailable.","التحليل غير متاح","Ƴeewtagol heɓaaka.")}finally{busy=false}}}){Text(t("Analyser","Analyze","تحليل","Ƴeewto"))}
 result?.let{r->
  Text(r.optString("month")+" · "+r.optString("as_of"))
  listOf("expected" to t("Loyers attendus","Rent due","الإيجار المستحق","Yoɓde cuudi fadduɗe"),"allocated" to t("Loyers imputés","Allocated rent","الإيجار المخصص","Yoɓde cuudi winnditaaɗe"),"overdue" to t("Impayés échus","Overdue balances","المتأخرات","Yoɓde ɓooynde"),"expenses" to t("Dépenses enregistrées","Recorded expenses","النفقات","Kuutorgol ceede winnditaangol"),"indicative_margin" to t("Marge indicative (pas la trésorerie)","Indicative margin (not cash flow)","هامش تقديري","Keɓal miijo (wonaa ceede e juuɗe)")).forEach{(k,label)->Text(label+" : "+r.optString(k)+" FCFA")}
  Text(t("Occupés / total aujourd’hui","Occupied / total today","المشغول / الإجمالي اليوم","Cuudi kuutoraaɗi / fuu hannde")+" : "+r.optString("occupied")+"/"+r.optString("units"))
  Text(t("Baux expirant sous 30 jours","Leases expiring within 30 days","عقود تنتهي خلال 30 يومًا","Konngoluuji cuudi gasooji e balɗe 30")+" : "+r.optString("expiring_30d"))
  if(r.optBoolean("no_dues"))Text(t("Aucune échéance enregistrée.","No recorded dues.","لا توجد مستحقات مسجلة","Alaa ñalngu yoɓde winnditaangu."))
  r.optJSONObject("advice")?.let{a->if(a.optBoolean("review_arrears"))Text(t("Examiner les impayés.","Review overdue balances.","راجع المتأخرات","Ƴeewto yoɓde ɓooynde."));if(a.optBoolean("review_vacancy"))Text(t("Examiner les logements vacants.","Review vacant units.","راجع الوحدات الشاغرة","Ƴeewto cuudi ɗi neɗɗo alaa."));if(a.optBoolean("review_expiring_leases"))Text(t("Examiner les échéances de bail.","Review upcoming lease expirations.","راجع العقود","Ƴeewto ñalɗi gasirɗi konngoluuji cuudi."));if(a.optBoolean("review_expenses"))Text(t("Examiner les dépenses.","Review expenses.","راجع النفقات","Ƴeewto kuutorgol ceede."))}
  Text(t("Loyers contractuels au début du mois suivant, non garantis","Contractual rent at next month start, not guaranteed","إيجار تعاقدي غير مضمون","Yoɓde cuudi e fuɗɗoode lewru arooru, tabbitinaaka")+" : "+r.optString("next_month_contractual")+" FCFA")
  previous?.let{p->Text(t("Écart des loyers imputés","Allocated rent change","تغير الإيجار المخصص","Seertugol yoɓde cuudi winnditaaɗe")+" : "+(r.optLong("allocated")-p.optLong("allocated"))+" FCFA")}
  OutlinedTextField(question,{question=it.take(240);answer=""},label={Text(t("Votre question","Your question","سؤالك","Naamnal maa"))})
  TextButton(enabled=question.isNotBlank(),onClick={val q=ownerQuestionTopic(question);answer=when{q=="overdue"->t("Impayés : ","Overdue: ","المتأخرات: ","Yoɓde ɓooynde: ")+r.optString("overdue")+" FCFA";q=="vacancy"->t("Vacants : ","Vacant: ","شاغر: ","Cuudi ɗi neɗɗo alaa: ")+r.optString("vacant");q=="expenses"->t("Dépenses : ","Expenses: ","النفقات: ","Kuutorgol ceede: ")+r.optString("expenses")+" FCFA";q=="leases"->t("Baux sous 30 jours : ","Leases within 30 days: ","عقود خلال 30 يوماً: ","Konngoluuji cuudi e balɗe 30: ")+r.optString("expiring_30d");q=="forecast"->t("Contractuel non garanti : ","Contractual, not guaranteed: ","تعاقدي غير مضمون: ","Yoɓde konngol tabbitinaaka: ")+r.optString("next_month_contractual")+" FCFA";q=="compare"->previous?.let{p->t("Écart imputé : ","Allocated change: ","التغير: ","Seertugol winnditaangol: ")+(r.getLong("allocated")-p.getLong("allocated"))+" FCFA"}?:t("Comparatif indisponible.","Comparison unavailable.","المقارنة غير متاحة","Yerondiral heɓaaka.");q=="margin"->t("Marge indicative, pas la trésorerie : ","Indicative margin, not cash flow: ","هامش تقديري وليس التدفق النقدي: ","Keɓal miijo: ")+r.optString("indicative_margin")+" FCFA";q=="rent"->t("Attendu / imputé : ","Expected / allocated: ","المستحق / المخصص: ","Faddugol / winnditaangol: ")+r.optString("expected")+" / "+r.optString("allocated")+" FCFA";else->t("Question non couverte.","Unsupported question.","سؤال غير مدعوم","Naamnal ngal alaa jaabawol.")}}){Text(t("Répondre","Answer","إجابة","Jaabo"))};TextButton(enabled=!busy,onClick={busy=true;scope.launch{try{val x=withContext(Dispatchers.IO){api.transverse(s,"n6_ai_priorities",JSONObject().put("month",month).also{if(site.isNotBlank())it.put("site_id",site)})};val labels=mapOf("arrears" to t("Impayés","Arrears","المتأخرات","Yoɓde ɓooynde"),"vacancy" to t("Logements vacants","Vacancy","الشواغر","Cuudi ɗi neɗɗo alaa"),"leases" to t("Échéances de bail","Lease expirations","انتهاء العقود","Konngoluuji"),"expenses" to t("Dépenses","Expenses","النفقات","Kuutorgol ceede"));val priorities=x.getJSONArray("priorities");val source=x.getString("source");require(source in setOf("gemini","deterministic"));val ordered=(0 until priorities.length()).map{labels.getValue(priorities.getString(it))};answer=(if(source=="gemini")t("Priorités IA : ","AI priorities: ","أولويات الذكاء الاصطناعي: ","Ardinooji IA: ") else t("Priorités métier : ","Business priorities: ","أولويات العمل: ","Ardinooji gollal: "))+ordered.joinToString(" → ").ifBlank{t("Aucune priorité détectée.","No priority detected.","لا توجد أولوية","Ardinoore alaa.")}}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Priorités indisponibles.","Priorities unavailable.","الأولويات غير متاحة","Ardinooji keɓaaka.")}finally{busy=false}}}){Text(t("Prioriser les actions à examiner","Prioritize reviews","ترتيب أولويات المراجعة","Suɓo ardinooji"))};if(answer.isNotBlank())Text(answer)
  Text(t("Conseils fondés sur le registre, aucune action automatique.","Ledger-based advice, no automatic action.","نصائح من السجل دون إجراء تلقائي","Waajuuji iwdi e deftere, gollal automatique alaa."))
 }
 if(msg.isNotEmpty())Text(msg)
}
