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
 OutlinedTextField(month,{month=it.take(7);result=null},enabled=!busy,label={Text(t("Mois (AAAA-MM)","Month (YYYY-MM)","الشهر"))})
 Button(enabled=!busy&&month.matches(Regex("[0-9]{4}-(0[1-9]|1[0-2])")),onClick={busy=true;msg="";result=null;scope.launch{try{result=withContext(Dispatchers.IO){api.transverse(s,"n6_owner_insights",JSONObject().put("month",month))}}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Analyse indisponible.","Analysis unavailable.","التحليل غير متاح")}finally{busy=false}}}){Text(t("Analyser","Analyze","تحليل"))}
 result?.let{r->
  Text(r.optString("month")+" · "+r.optString("as_of"))
  listOf("expected" to t("Loyers attendus","Rent due","الإيجار المستحق"),"allocated" to t("Loyers imputés","Allocated rent","الإيجار المخصص"),"overdue" to t("Impayés échus","Overdue balances","المتأخرات"),"expenses" to t("Dépenses enregistrées","Recorded expenses","النفقات"),"indicative_margin" to t("Marge indicative (pas la trésorerie)","Indicative margin (not cash flow)","هامش تقديري")).forEach{(k,label)->Text(label+" : "+r.optString(k)+" FCFA")}
  Text(t("Occupés / total aujourd’hui","Occupied / total today","المشغول / الإجمالي اليوم")+" : "+r.optString("occupied")+"/"+r.optString("units"))
  Text(t("Baux expirant sous 30 jours","Leases expiring within 30 days","عقود تنتهي خلال 30 يومًا")+" : "+r.optString("expiring_30d"))
  if(r.optBoolean("no_dues"))Text(t("Aucune échéance enregistrée.","No recorded dues.","لا توجد مستحقات مسجلة"))
  r.optJSONObject("advice")?.let{a->if(a.optBoolean("review_arrears"))Text(t("Examiner les impayés.","Review overdue balances.","راجع المتأخرات"));if(a.optBoolean("review_vacancy"))Text(t("Examiner les logements vacants.","Review vacant units.","راجع الوحدات الشاغرة"));if(a.optBoolean("review_expiring_leases"))Text(t("Examiner les échéances de bail.","Review upcoming lease expirations.","راجع العقود"));if(a.optBoolean("review_expenses"))Text(t("Examiner les dépenses.","Review expenses.","راجع النفقات"))}
  Text(t("Conseils fondés sur le registre, aucune action automatique.","Ledger-based advice, no automatic action.","نصائح من السجل دون إجراء تلقائي"))
 }
 if(msg.isNotEmpty())Text(msg)
}
