package cm.naxa.loyable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.*
import org.json.JSONObject
import java.time.YearMonth
import java.time.ZoneId
@Composable internal fun OwnerInsightPanel(api:LoyableAuth,s:NativeSession,locale:String){
 if(s.role!="owner")return
 fun t(fr:String,en:String,ar:String)=when(locale){"en"->en;"ar"->ar;else->fr}
 val scope=rememberCoroutineScope();var month by remember{mutableStateOf(YearMonth.now(ZoneId.of("Africa/Douala")).toString())};var result by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 var sites by remember{mutableStateOf(emptyList<JSONObject>())};var site by remember{mutableStateOf("")};var previous by remember{mutableStateOf<JSONObject?>(null)};var question by remember{mutableStateOf("")};var answer by remember{mutableStateOf("")}
 LaunchedEffect(Unit){try{val list=withContext(Dispatchers.IO){api.transverse(s,"n6_owner_insights",JSONObject().put("mode","sites")).getJSONArray("sites")};sites=(0 until list.length()).map{list.getJSONObject(it)}}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Sites indisponibles.","Sites unavailable.","المواقع غير متاحة")}}
 TextButton(enabled=!busy,onClick={site="";result=null;previous=null;answer=""}){Text(t("Tous les sites","All sites","جميع المواقع")+if(site.isEmpty())" ✓" else "")}
 sites.forEach{x->TextButton(enabled=!busy,onClick={site=x.getString("id");result=null;previous=null;answer=""}){Text(x.getString("name")+if(site==x.getString("id"))" ✓" else "")}}
 OutlinedTextField(month,{month=it.take(7);result=null;previous=null;answer=""},enabled=!busy,label={Text(t("Mois (AAAA-MM)","Month (YYYY-MM)","الشهر"))})
 Button(enabled=!busy&&month.matches(Regex("[0-9]{4}-(0[1-9]|1[0-2])")),onClick={busy=true;msg="";result=null;scope.launch{try{val pair=withContext(Dispatchers.IO){val input:(String)->JSONObject={m->JSONObject().put("month",m).also{if(site.isNotBlank())it.put("site_id",site)}};api.transverse(s,"n6_owner_insights",input(month)) to api.transverse(s,"n6_owner_insights",input(YearMonth.parse(month).minusMonths(1).toString()))};result=pair.first;previous=pair.second;answer=""}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Analyse indisponible.","Analysis unavailable.","التحليل غير متاح")}finally{busy=false}}}){Text(t("Analyser","Analyze","تحليل"))}
 result?.let{r->
  Text(r.optString("month")+" · "+r.optString("as_of"))
  listOf("expected" to t("Loyers attendus","Rent due","الإيجار المستحق"),"allocated" to t("Loyers imputés","Allocated rent","الإيجار المخصص"),"overdue" to t("Impayés échus","Overdue balances","المتأخرات"),"expenses" to t("Dépenses enregistrées","Recorded expenses","النفقات"),"indicative_margin" to t("Marge indicative (pas la trésorerie)","Indicative margin (not cash flow)","هامش تقديري")).forEach{(k,label)->Text(label+" : "+r.optString(k)+" FCFA")}
  Text(t("Occupés / total aujourd’hui","Occupied / total today","المشغول / الإجمالي اليوم")+" : "+r.optString("occupied")+"/"+r.optString("units"))
  Text(t("Baux expirant sous 30 jours","Leases expiring within 30 days","عقود تنتهي خلال 30 يومًا")+" : "+r.optString("expiring_30d"))
  if(r.optBoolean("no_dues"))Text(t("Aucune échéance enregistrée.","No recorded dues.","لا توجد مستحقات مسجلة"))
  r.optJSONObject("advice")?.let{a->if(a.optBoolean("review_arrears"))Text(t("Examiner les impayés.","Review overdue balances.","راجع المتأخرات"));if(a.optBoolean("review_vacancy"))Text(t("Examiner les logements vacants.","Review vacant units.","راجع الوحدات الشاغرة"));if(a.optBoolean("review_expiring_leases"))Text(t("Examiner les échéances de bail.","Review upcoming lease expirations.","راجع العقود"));if(a.optBoolean("review_expenses"))Text(t("Examiner les dépenses.","Review expenses.","راجع النفقات"))}
  Text(t("Loyers contractuels au début du mois suivant, non garantis","Contractual rent at next month start, not guaranteed","إيجار تعاقدي غير مضمون")+" : "+r.optString("next_month_contractual")+" FCFA")
  previous?.let{p->Text(t("Écart des loyers imputés","Allocated rent change","تغير الإيجار المخصص")+" : "+(r.optLong("allocated")-p.optLong("allocated"))+" FCFA")}
  OutlinedTextField(question,{question=it.take(240);answer=""},label={Text(t("Votre question","Your question","سؤالك"))})
  TextButton(enabled=question.isNotBlank(),onClick={val q=question.lowercase();answer=when{listOf("impay","retard","overdue","arrear","متأخر").any{q.contains(it)}->t("Impayés : ","Overdue: ","المتأخرات: ")+r.optString("overdue")+" FCFA";listOf("vacan","occup","شاغ").any{q.contains(it)}->t("Vacants : ","Vacant: ","شاغر: ")+r.optString("vacant");listOf("dépens","depens","charge","expense","نفق").any{q.contains(it)}->t("Dépenses : ","Expenses: ","النفقات: ")+r.optString("expenses")+" FCFA";listOf("bail","lease","عقد").any{q.contains(it)}->t("Baux sous 30 jours : ","Leases within 30 days: ","عقود خلال 30 يوماً: ")+r.optString("expiring_30d");listOf("prévi","previ","prochain","forecast","next","توقع").any{q.contains(it)}->t("Contractuel non garanti : ","Contractual, not guaranteed: ","تعاقدي غير مضمون: ")+r.optString("next_month_contractual")+" FCFA";listOf("compar","évol","مقارن").any{q.contains(it)}->t("Écart imputé : ","Allocated change: ","التغير: ")+(r.optLong("allocated")-(previous?.optLong("allocated")?:r.optLong("allocated")))+" FCFA";listOf("loyer","rent","إيجار").any{q.contains(it)}->t("Attendu / imputé : ","Expected / allocated: ","المستحق / المخصص: ")+r.optString("expected")+" / "+r.optString("allocated")+" FCFA";else->t("Question non couverte.","Unsupported question.","سؤال غير مدعوم")}}){Text(t("Répondre","Answer","إجابة"))};if(answer.isNotBlank())Text(answer)
  Text(t("Conseils fondés sur le registre, aucune action automatique.","Ledger-based advice, no automatic action.","نصائح من السجل دون إجراء تلقائي"))
 }
 if(msg.isNotEmpty())Text(msg)
}
