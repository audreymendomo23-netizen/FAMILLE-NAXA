package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.isActive
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID
import java.text.NumberFormat
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale

private val billingCopy=mapOf(
 "fr" to listOf("Abonnement et parrainage","Consulter mon abonnement","Chambres en gestion","Montant mensuel","Échéance","Actif","Expiré ou suspendu","Renouveler","Mensuel","Annuel","Préparer le renouvellement","En attente de confirmation","Aucun paiement n’a été confirmé.","Mon code de parrainage","Filleuls qualifiés","Rattacher un code","Code du parrain","Indisponible","Réessayer","Historique des périodes","Récompenses","Rappels d’échéance"),
 "en" to listOf("Subscription and referrals","View subscription","Managed rooms","Monthly amount","Expiry","Active","Expired or suspended","Renew","Monthly","Annual","Prepare renewal","Awaiting confirmation","No payment has been confirmed.","My referral code","Qualified referrals","Attach a code","Sponsor code","Unavailable","Try again","Period history","Rewards","Expiry reminders"),
 "ff-CM" to listOf("Joɓdi e ballal","Hollu joɓdi am","Cuɓi toppitaaɗi","Joɓdi lewru","Ñalngu timmugol","Huuwata","Timmii walla dartii","Hesɗitin","Lewru","Hitaande","Hebul hesɗitingol","Faddu tabbitinol","Joɓdi tabbitinaaka.","Kode ballal am","Ɓe tabbitinaaɓe","Jokkondir kode","Kode ballooɗo","Heɓotaako","Eto kadi","Aslol joɓdi","Njoɓdi ballal","Tintinol timmugol")
)
internal fun billingExpiryLabel(value:String?, locale:String):String{
 if(value.isNullOrBlank())return "—"
 val date=runCatching{LocalDate.parse(value)}.getOrElse{
  runCatching{OffsetDateTime.parse(value).atZoneSameInstant(ZoneId.of("Africa/Douala")).toLocalDate()}.getOrNull()
 }?:return "—"
 return date.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(Locale.forLanguageTag(if(locale=="ff-CM")"fr-CM" else locale)))
}

@Composable internal fun BillingPanel(api:LoyableAuth,s:NativeSession,locale:String,initialReferral:String="",showTitle:Boolean=true){
 val t=billingCopy[locale]?:billingCopy.getValue("fr");val scope=rememberCoroutineScope();val context=LocalContext.current
 val share=if(locale=="en")listOf("Share referral link","Referral QR") else if(locale=="ff-CM")listOf("Lollin jokkol ballal","QR ballal") else listOf("Partager le lien de parrainage","QR de parrainage")
 var data by remember{mutableStateOf<JSONObject?>(null)}
 var intent by remember{mutableStateOf<JSONObject?>(null)}
 var code by remember(initialReferral){mutableStateOf(initialReferral)};var mine by remember{mutableStateOf("")}
 var plan by remember{mutableStateOf("")};var cadence by remember{mutableStateOf("monthly")};var channel by remember{mutableStateOf("mtn_momo")}
 var reference by remember{mutableStateOf("")};var payer by remember{mutableStateOf("")};var occurred by remember{mutableStateOf("")}
 val details=if(locale=="en")listOf("Referral history","Pending","Qualified","Under review","Invalidated","Mark as read","Read","Monthly","Annual") else if(locale=="ff-CM")listOf("Aslol ballal","Faddu","Tabbitinaama","Ena ƴeewtee","Ittinaama","Maandee jaŋngaama","Jaŋngaama","Lewru","Hitaande") else listOf("Historique des filleuls","En attente","Qualifié","En vérification","Invalidé","Marquer comme lu","Lu","Mensuel","Annuel")
 val declaration=when(locale){"en"->listOf("Payment reference","Payer phone number","Payment time (Douala, YYYY-MM-DD HH:mm)","Submit declaration");"ff-CM"->listOf("Innol joɓdi","Limoore telefoon","Waktu joɓdi (Douala, YYYY-MM-DD HH:mm)","Neldu hollirde");else->listOf("Référence du paiement","Numéro du payeur","Date et heure du paiement (Douala, AAAA-MM-JJ HH:mm)","Déclarer le paiement")}
 var requestId by remember{mutableStateOf<String?>(null)}
 var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)}
 val outbox=remember(context){ReminderReadStore.open(context.applicationContext)}
 var queued by remember(s.org,s.member,s.device){mutableIntStateOf(0)}
 var refused by remember{mutableStateOf(false)}
 val syncCopy=when(locale){"en"->listOf("Saved on this device — transmission pending","Retry transmission","Transmission refused; refresh the subscription.");"ff-CM"->listOf("Danndaama e kaɓirgol ngol — faddu neldugol","Eto neldugol kadi","Neldugol salaama.");else->listOf("Enregistré sur cet appareil — transmission en attente","Réessayer la transmission","Transmission refusée ; actualisez l’abonnement.")}
 LaunchedEffect(s.org,s.member,s.device){val count=withContext(Dispatchers.IO){outbox.events().pending(s.org,s.member,s.device).size};withContext(Dispatchers.Main.immediate){queued=count}}
 fun syncRead(deadline:String?=null){
  if(busy||s.expiresAt<=System.currentTimeMillis())return
  busy=true;error=false;refused=false
  scope.launch(Dispatchers.Main.immediate){
   try{
    val result=withContext(Dispatchers.IO){
     val dao=outbox.events()
     if(deadline!=null)dao.enqueue(ReminderReadEvent(s.org,s.member,s.device,java.time.Instant.parse(deadline).toString()))
     flushReminderReads(dao,s,{s.expiresAt>System.currentTimeMillis()}){event->api.syncReminderRead(s,event)}
    }
    refused=result.second>0
    if(result.first>0)data=withContext(Dispatchers.IO){api.billing(s,"billing_status")}
   }catch(e:CancellationException){throw e}catch(e:Exception){error=true}
   finally{if(kotlinx.coroutines.currentCoroutineContext().isActive){queued=withContext(Dispatchers.IO){outbox.events().pending(s.org,s.member,s.device).size};busy=false}}
  }
 }
 LaunchedEffect(s.org,s.member,s.device){while(s.expiresAt>System.currentTimeMillis()){kotlinx.coroutines.delay(15000);withContext(Dispatchers.Main.immediate){if(queued>0&&!busy)syncRead()}}}
 LaunchedEffect(mine,data?.optString("valid_until")){if(mine.isNotBlank()){val expiry=runCatching{java.time.Instant.parse(data?.getString("valid_until")).toEpochMilli()}.getOrNull();if(expiry!=null){kotlinx.coroutines.delay((expiry-System.currentTimeMillis()).coerceAtLeast(0));withContext(Dispatchers.Main.immediate){mine=""}}}}
 fun shareReferral(){if(busy||mine.isBlank())return;busy=true;scope.launch(Dispatchers.Main.immediate){try{val latest=withContext(Dispatchers.IO){api.billing(s,"billing_referral_code")};if(!latest.optBoolean("active")||latest.optString("code")!=mine){mine="";return@launch};context.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT,ReferralEntry.link(mine)),share[0]))}catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}}}
 fun money(n:Long)=NumberFormat.getIntegerInstance(Locale.forLanguageTag(if(locale=="ff-CM")"fr-CM" else locale)).format(n)+" FCFA"
 fun action(name:String,body:JSONObject=JSONObject()){
  if(busy)return;busy=true;error=false;scope.launch(Dispatchers.Main.immediate){
   try{
    val r=withContext(Dispatchers.IO){api.billing(s,name,body)}
    when(name){
     "billing_status"->{data=r;if(!r.optBoolean("active"))mine=""}
     "billing_enable_free"->{data=withContext(Dispatchers.IO){api.billing(s,"billing_status")};plan="";requestId=null;intent=null}
     "billing_create_intent"->intent=r.getJSONObject("intent")
     "billing_declare_credit"->{intent=intent?.let{JSONObject(it.toString()).put("status",r.getString("status"))};reference="";payer="";occurred="";data=withContext(Dispatchers.IO){api.billing(s,"billing_status")}}
     "billing_referral_code"->mine=if(r.optBoolean("active"))r.getString("code") else ""
     "billing_reminder_read"->data=withContext(Dispatchers.IO){api.billing(s,"billing_status")}
     "billing_attach_referral"->{code="";data=withContext(Dispatchers.IO){api.billing(s,"billing_status")}}
    }
   }catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}
  }
 }
 LaunchedEffect(s.org,s.member,s.device){if(data==null)action("billing_status")}
 val subscriptionTitle=when(locale){"en"->"My subscription";"ff-CM"->t[0];"ar"->"اشتراكي";else->"Mon abonnement"}
 val chooseTitle=when(locale){"en"->"Choose your plan";"ff-CM"->t[7];"ar"->"اختر باقتك";else->"Choisissez votre formule"}
 if(showTitle) LivingSectionTitle(subscriptionTitle)
 val d=data
 val useMotion=livingMotionEnabled()
 var showTariffDetails by remember(s.org,s.member,s.device){mutableStateOf(false)}
 if(d?.optBoolean("configured")==true){
  val active=d.optBoolean("active")||d.optBoolean("free_active")
  val currentPlan=if(d.optBoolean("free_active"))"FREE" else d.optString("paid_plan").takeIf{it in setOf("access","premium")}?.uppercase(Locale.ROOT)
  Surface(Modifier.fillMaxWidth().testTag("billing-current-summary"),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.surfaceContainerLow){
   Column(Modifier.padding(horizontal=16.dp,vertical=12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text(listOfNotNull(currentPlan,if(active)t[5] else t[6]).joinToString(" · "),
     style=MaterialTheme.typography.titleMedium,color=if(active)MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
    Text(t[3],style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
    Text(money(if(d.optBoolean("free_active"))0L else d.getLong("monthly_amount")),style=MaterialTheme.typography.headlineSmall)
    Text(t[2]+" : "+d.getInt("rooms"),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
    Text(t[4]+" : "+billingExpiryLabel(d.optString("valid_until"),locale),style=MaterialTheme.typography.bodyMedium)
   }
  }
 }
 if(data==null){
  if(busy)LivingListSkeleton()
  if(error)Surface(Modifier.fillMaxWidth().testTag("billing-status-error"),shape=MaterialTheme.shapes.medium,
   color=MaterialTheme.colorScheme.errorContainer,contentColor=MaterialTheme.colorScheme.onErrorContainer){
   Text(t[17],Modifier.padding(horizontal=12.dp,vertical=10.dp),style=MaterialTheme.typography.bodyMedium)
  }
 }
 TextButton(modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("billing-status-refresh"),
  enabled=!busy,onClick={action("billing_status")}){Text(t[1])}
 val catalogue=when(locale){
  "en"->listOf("1 unit and up to 2 tenants. Essential management. No maintenance or NAXA SERVICES access.","Marketplace: 2,000 FCFA / 6 listings; 500 FCFA extra; 2 months.","Single site, advanced management, maintenance, marketplace and NAXA SERVICES.","All Access features, multiple sites, owners and associates.","Monthly rates by number of properties. Eligible annual plans offer a year for the price of ten months.")
  "ff-CM"->listOf("Suudu 1, hoɗɓe 2. NAXA SERVICES e maintenance alaa.","Marketplace: 2 000 FCFA / 6; 500 FCFA ɓeydaangal; lebbi ɗiɗi.","Nokku gooto, maintenance e NAXA SERVICES.","Nokkuuji keewɗi e renndiiɓe.","Njoddi lewru; hitaande ×10.")
  "ar"->listOf("وحدة سكنية واحدة ومستأجران كحد أقصى. لا صيانة ولا وصول إلى NAXA SERVICES.","السوق: 2000 فرنك لستة إعلانات و500 لكل إعلان إضافي لمدة شهرين.","موقع واحد وإدارة متقدمة وصيانة وسوق وNAXA SERVICES.","كل مزايا Access ومواقع وملاك وشركاء متعددون.","الأسعار الشهرية حسب عدد الوحدات السكنية. للباقات المؤهلة، سنة بسعر عشرة أشهر.")
  else->listOf("1 logement et 2 locataires maximum. Gestion essentielle. Sans centre de maintenance ni accès NAXA SERVICES.","Marketplace : 2 000 FCFA / 6 annonces, 500 FCFA supplémentaire, 2 mois.","Monosite, gestion avancée, maintenance, Marketplace et NAXA SERVICES.","Toutes les fonctions Access, multisite, multi-propriétaires et multi-associés.","Tarifs mensuels selon le nombre de logements. Pour les offres éligibles, un an au prix de dix mois.")
 }
 LivingSectionTitle(chooseTitle,compact=true)
 BoxWithConstraints(Modifier.fillMaxWidth().testTag("billing-offers")){
  if(maxWidth>=320.dp&&LocalDensity.current.fontScale<=1.15f)Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
   LivingOfferCard("ACCESS — "+money(500L),catalogue[2],Modifier.weight(1f))
   LivingOfferCard("PREMIUM — "+money(1000L),catalogue[3],Modifier.weight(1f),emphasized=true)
  }else Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
   LivingOfferCard("ACCESS — "+money(500L),catalogue[2],Modifier.fillMaxWidth())
   LivingOfferCard("PREMIUM — "+money(1000L),catalogue[3],Modifier.fillMaxWidth(),emphasized=true)
  }
 }
 val tariffLabel=when(locale){"en"->"Free plan and price details";"ar"->"الباقة المجانية وتفاصيل الأسعار";"ff-CM"->"FREE · Njoddi";else->"Offre gratuite et détail des tarifs"}
 TextButton(onClick={showTariffDetails=!showTariffDetails},modifier=Modifier.heightIn(min=48.dp).testTag("billing-tariff-details")){
  Text((if(showTariffDetails)"−  " else "+  ")+tariffLabel)
 }
 AnimatedVisibility(showTariffDetails,enter=if(useMotion)fadeIn() else EnterTransition.None,exit=if(useMotion)fadeOut() else ExitTransition.None){
  Column(Modifier.fillMaxWidth().testTag("billing-tariff-details-content"),verticalArrangement=Arrangement.spacedBy(6.dp)){
   LivingOfferCard("FREE — "+money(0L),catalogue[0]+"\n"+catalogue[1],Modifier.fillMaxWidth())
   Text(catalogue[4],style=MaterialTheme.typography.bodySmall)
   listOf("1–5" to 500L,"6–20" to 400L,"21–50" to 300L,"51+" to 250L).forEach{(range,rate)->Text("$range : ACCESS "+money(rate)+" / PREMIUM "+money(rate*2),style=MaterialTheme.typography.bodySmall)}
  }
 }
 if(d?.optBoolean("free_available")==true&&!d.optBoolean("free_active"))Button(enabled=!busy,onClick={action("billing_enable_free")}){Text(when(locale){"en"->"Activate FREE";"ar"->"تفعيل FREE";"ff-CM"->"Fuɗɗo FREE";else->"Activer FREE"})}
 if(d?.optBoolean("free_active")==true)Text("FREE — "+money(0L))
 if(d!=null){
  if(!d.optBoolean("configured"))Text(t[17])else{
   val selectedPlanValid=plan.isEmpty()||(d.optString("catalogue_version")=="marginal-v1"&&plan in listOf("access","premium")&&(!d.optBoolean("active")||plan==d.optString("paid_plan")))
   val selectedQuote=if(selectedPlanValid&&plan.isNotEmpty())d.optJSONObject("plan_quotes")?.optJSONObject(plan) else null
   fun amountOrNull(obj:JSONObject?,key:String):Long? { val raw=obj?.opt(key);return if(raw is Number&&raw.toDouble().isFinite()&&raw.toDouble()>=0&&raw.toDouble()<=9007199254740991.0&&raw.toDouble()==raw.toLong().toDouble())raw.toLong() else null }
   val annualAmount=if(plan.isEmpty())amountOrNull(d,"annual_amount") else amountOrNull(selectedQuote,"annual")
   val quoteAvailable=selectedPlanValid&&(plan.isEmpty()||amountOrNull(selectedQuote,cadence)!=null)&&(cadence!="annual"||annualAmount!=null)
   Text(t[7],style=MaterialTheme.typography.titleMedium)
   if(d.optString("catalogue_version")=="marginal-v1"){
    Text(when(locale){"en"->"Plan";"ar"->"الباقة";"ff-CM"->"Joɓdi";else->"Formule"})
    listOf("","access","premium").filter{it.isEmpty()||!d.optBoolean("active")||it==d.optString("paid_plan")}.forEach{choice->
     val currentLabel=when(locale){"en"->"Current plan";"ar"->"الباقة الحالية";"ff-CM"->"Joɓdi jooni";else->"Formule actuelle"}
     val label=if(choice.isNotEmpty())choice.uppercase(Locale.ROOT) else if(d.optBoolean("free_active"))"FREE" else when(val paid=d.optString("paid_plan")){"access","premium"->paid.uppercase(Locale.ROOT);else->currentLabel}
     LivingChoice(label,plan==choice,!busy,{plan=choice;cadence="monthly";requestId=null;intent=null},Modifier.fillMaxWidth())
    }
    if(plan.isNotEmpty())amountOrNull(selectedQuote,cadence)?.let{Text(money(it))}
   }
   LivingSectionTitle(when(locale){"en"->"Duration";"ar"->"المدة";"ff-CM"->t[8];else->"Durée"},compact=true)
   Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
    LivingChoice(t[8],cadence=="monthly",!busy,{cadence="monthly";requestId=null;intent=null},Modifier.weight(1f))
    if(annualAmount!=null||cadence=="annual")LivingChoice(t[9]+" — "+(annualAmount?.let{money(it)}?:t[17]),cadence=="annual",!busy&&annualAmount!=null,{cadence="annual";requestId=null;intent=null},Modifier.weight(1f))
   }
   LivingSectionTitle(when(locale){"en"->"Payment method";"ar"->"طريقة الدفع";"ff-CM"->t[7];else->"Moyen de paiement"},compact=true)
   @Composable fun PaymentChoice(label:String,value:String,modifier:Modifier){
    LivingChoice(label,channel==value,!busy,{channel=value;requestId=null;intent=null},modifier)
   }
   BoxWithConstraints(Modifier.fillMaxWidth().testTag("billing-payment-options")){
    if(maxWidth>=280.dp&&LocalDensity.current.fontScale<=1.2f){
     Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
      PaymentChoice("Orange Money","orange_money",Modifier.weight(1f))
      PaymentChoice("MTN MoMo","mtn_momo",Modifier.weight(1f))
     }
    }else Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(6.dp)){
     PaymentChoice("Orange Money","orange_money",Modifier.fillMaxWidth())
     PaymentChoice("MTN MoMo","mtn_momo",Modifier.fillMaxWidth())
    }
   }
   val payable=if(plan.isNotEmpty())amountOrNull(selectedQuote,cadence) else if(cadence=="annual")annualAmount else amountOrNull(d,"monthly_amount")
   Surface(Modifier.fillMaxWidth().testTag("billing-payable"),shape=MaterialTheme.shapes.large,
    color=MaterialTheme.colorScheme.primaryContainer,contentColor=MaterialTheme.colorScheme.onPrimaryContainer){
    Column(Modifier.padding(horizontal=14.dp,vertical=10.dp),verticalArrangement=Arrangement.spacedBy(2.dp)){
     Text(when(locale){"en"->"Amount due";"ar"->"المبلغ المستحق";"ff-CM"->t[3];else->"Montant à payer"},
      style=MaterialTheme.typography.labelLarge,modifier=Modifier.semantics{heading()})
     Text(payable?.let{money(it)}?:t[17],style=MaterialTheme.typography.headlineSmall)
    }
   }
   Button(modifier=Modifier.fillMaxWidth(),enabled=!busy&&d.getInt("rooms")>0&&!d.optBoolean("suspended")&&quoteAvailable&&(!d.optBoolean("free_active")||plan.isNotEmpty()),onClick={
    val id=requestId?:UUID.randomUUID().toString().also{requestId=it}
    action("billing_create_intent",JSONObject().put("request_id",id).put("cadence",cadence).put("channel",channel).apply{if(plan.isNotEmpty()&&d.optString("catalogue_version")=="marginal-v1")put("plan",plan)})
   }){Text(t[10])}
   intent?.let{i->Text(money(i.getLong("amount"))+" — "+if(i.getString("status")=="pending")t[11] else i.getString("status"));if(i.getString("status")=="pending"){
    Surface(Modifier.fillMaxWidth().testTag("billing-pending-verification"),shape=MaterialTheme.shapes.medium,
     color=MaterialTheme.colorScheme.tertiaryContainer,contentColor=MaterialTheme.colorScheme.onTertiaryContainer){
     Text(t[12],Modifier.padding(horizontal=12.dp,vertical=8.dp),style=MaterialTheme.typography.bodyMedium)
    }
    OutlinedTextField(reference,{reference=it.uppercase().take(100)},label={Text(declaration[0])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("billing-reference"))
    OutlinedTextField(payer,{payer=it.filter{c->c in '0'..'9'}.take(9)},label={Text(declaration[1])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("billing-payer"))
    OutlinedTextField(occurred,{occurred=it.take(16)},label={Text(declaration[2])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("billing-time"))
    val iso=runCatching{java.time.LocalDateTime.parse(occurred.replace(" ","T")).atOffset(java.time.ZoneOffset.ofHours(1)).toInstant().toString()}.getOrNull()
    Button(enabled=!busy&&reference.filter{it in 'A'..'Z'||it in '0'..'9'}.length>=6&&payer.matches(Regex("6[0-9]{8}"))&&iso!=null,onClick={action("billing_declare_credit",JSONObject().put("intent_id",i.getString("id")).put("reference",reference).put("payer",payer).put("occurred_at",iso))}){Text(declaration[3])}
   }}
   LivingSectionTitle(when(locale){"en"->"Referrals";"ff-CM"->t[13];"ar"->"الإحالات";else->"Parrainage"},compact=true)
   val canShare=mine.isNotBlank()&&d.optBoolean("active")
   if(!canShare)Button(enabled=!busy&&d.optBoolean("active"),onClick={action("billing_referral_code")}){Text(t[13])}
   if(canShare){
    Surface(Modifier.fillMaxWidth().testTag("billing-referral-qr"),shape=MaterialTheme.shapes.large,
     color=MaterialTheme.colorScheme.surfaceContainerLow){
     Column(Modifier.fillMaxWidth().padding(vertical=12.dp,horizontal=16.dp),
      horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(8.dp)){
      Text(mine,style=MaterialTheme.typography.titleMedium)
      val qr=remember(mine){ReferralEntry.bitmap(mine).asImageBitmap()}
      Surface(color=androidx.compose.ui.graphics.Color.White,shape=MaterialTheme.shapes.medium){
       Image(qr,share[1],Modifier.padding(8.dp).size(164.dp))
      }
      Button(enabled=!busy,onClick={shareReferral()},modifier=Modifier.heightIn(min=48.dp)){Text(share[0])}
     }
    }
   }
   val refs=d.getJSONObject("referrals");Text(t[14]+" : "+refs.getInt("qualified")+" — "+refs.getInt("progress")+"/3")
   OutlinedTextField(code,{code=it.uppercase().take(28)},label={Text(t[16])},enabled=!busy,modifier=Modifier.fillMaxWidth())
   Button(enabled=!busy&&code.matches(Regex("LYR-[A-F0-9]{24}")),onClick={action("billing_attach_referral",JSONObject().put("code",code))}){Text(t[15])}
   Text(details[0],style=MaterialTheme.typography.titleMedium);val members=refs.optJSONArray("members");if(members!=null)for(i in 0 until members.length()){val r=members.getJSONObject(i);val state=when(r.getString("state")){"qualified"->2;"review"->3;"invalidated"->4;else->1};Text(r.getString("name")+" — "+details[state]);Text(r.getString("attached_at")+(if(r.isNull("cadence"))"" else " · "+details[if(r.getString("cadence")=="annual")8 else 7]));if(state==2&&!r.isNull("qualified_at"))Text(r.getString("qualified_at"))}
   Text(t[19],style=MaterialTheme.typography.titleMedium);val history=d.getJSONArray("history");for(i in 0 until history.length()){val p=history.getJSONObject(i);Text(p.getString("starts_at")+" – "+p.getString("ends_at")+" · "+money(p.getLong("amount")))}
   Text(t[20],style=MaterialTheme.typography.titleMedium);val rewards=refs.getJSONArray("rewards");for(i in 0 until rewards.length()){val r=rewards.getJSONObject(i);Text(r.getInt("wave").toString()+" · "+r.getString("state"))}
   Text(t[21],style=MaterialTheme.typography.titleMedium);val reminders=d.getJSONArray("reminders");for(i in 0 until reminders.length()){val r=reminders.getJSONObject(i);Text(r.getString("deadline")+" · "+r.getInt("rooms")+" · "+money(r.getLong("amount")));if(r.getString("state")=="sent")Button(enabled=!busy,onClick={syncRead(r.getString("deadline"))}){Text(details[5])}else Text(details[6])}
  }
 }
 if(queued>0){Text(syncCopy[0]+" ("+queued+")");Button(enabled=!busy,onClick={syncRead()}){Text(syncCopy[1])}}
 if(refused)Text(syncCopy[2],color=MaterialTheme.colorScheme.error)
 if(error&&data!=null)Text(t[18],color=MaterialTheme.colorScheme.error)
 Spacer(Modifier.height(12.dp))
}
