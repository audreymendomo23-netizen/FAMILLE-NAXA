package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID

private val words=mapOf("fr" to listOf("Notifications","Assistance","FAQ","Vidéosurveillance","Actualiser","Enregistrer","Aucun résultat","Opération indisponible ou refusée","Sujet","Message","Envoyer","Créer une demande","Marquer comme lu","Archiver","Notifications push","Heures calmes","Rechercher","Fermer","Appel audio","Partager mon écran","Arrêter le partage","Mes documents","Pièces jointes","Ajouter","Consulter","Langue","Enrôler une passerelle","Caméras","Historique","Direct","Rejouer","Accès technique non disponible","Confirmer","Catégorie"),"en" to listOf("Notifications","Support","FAQ","Video security","Refresh","Save","No results","Operation unavailable or denied","Subject","Message","Send","Create a request","Mark as read","Archive","Push notifications","Quiet hours","Search","Close","Audio call","Share my screen","Stop sharing","My documents","Attachments","Add","View","Language","Enroll gateway","Cameras","History","Live","Replay","Technical access unavailable","Confirm","Category"),"ff-CM" to listOf("Tintine","Ballal","Ɗaɓɓitanɗe","Kisal kamera","Hesɗitin","Danndu","Alaa ko yiytaa","Golle heɓotaako","Tiitoonde","Ɓatakuru","Neldu","Sos ɗaɓɓitannde","Maandaama janngaama","Danndu","Tintine push","Sahaa deeƴre","Yiylo","Uddu","Noddu","Lollin yaynirde am","Dartin lollingol","Ɗereeji am","Ɗereeji","Ɓeydu","Ƴeewto","Ɗemngal","Seŋu kaɓirgol","Kameraaji","Aslol","Jooni","Ƴeewto kadi","Naatugol heɓotaako","Tabbitin","Fedde"),"ar" to listOf("الإشعارات","الدعم","الأسئلة الشائعة","المراقبة بالفيديو","تحديث","حفظ","لا توجد نتائج","العملية غير متاحة أو مرفوضة","الموضوع","الرسالة","إرسال","إنشاء طلب","تحديد كمقروء","أرشفة","إشعارات الهاتف","ساعات الهدوء","بحث","إغلاق","مكالمة صوتية","مشاركة شاشتي","إيقاف المشاركة","مستنداتي","المرفقات","إضافة","عرض","اللغة","تسجيل بوابة","الكاميرات","السجل","مباشر","إعادة تشغيل","الوصول التقني غير متاح","تأكيد","الفئة"))
private val notificationTitles=mapOf("rent.due" to listOf("Échéance de loyer","Rent due","Ñalngu yoɓde suudu","موعد استحقاق الإيجار"),"rent.overdue" to listOf("Loyer en retard","Overdue rent","Yoɓde suudu ɓooynde","إيجار متأخر"),"rent.declared" to listOf("Paiement déclaré","Payment declared","Yoɓde humpitaande","تم التصريح بالدفع"),"rent.confirmed" to listOf("Paiement confirmé","Payment confirmed","Yoɓde tabbitinaande","تم تأكيد الدفع"),"rent.rejected" to listOf("Déclaration rejetée","Declaration rejected","Humpito salaango","تم رفض التصريح"),"rent.receipt_available" to listOf("Reçu disponible","Receipt available","Seedamfaagu ena heɓoo","إيصال الدفع متاح"),"rent.discharge_available" to listOf("Quittance disponible","Rent discharge available","Ɗerewol yoɓde ena heɓoo","مخالصة الإيجار متاحة"),"rent.reminder_published" to listOf("Rappel de loyer","Rent reminder","Ciiftinol yoɓde suudu","تذكير بالإيجار"),"mail.accepted" to listOf("Courriel accepté par le fournisseur","Email accepted by provider","Ɓatakuru jaɓaangu","تم قبول البريد من مزود الخدمة"),"mail.failed" to listOf("Envoi de courriel à vérifier","Email delivery needs review","Ƴeewto neldol ɓatakuru","إرسال البريد يحتاج إلى مراجعة"),"lease.requested" to listOf("Demande relative au bail","Lease request","Ɗaɓɓitannde dow sarɗi suudu","طلب متعلق بعقد الإيجار"),"lease.decided" to listOf("Décision concernant le bail","Lease decision","Ñaawoore dow sarɗi","قرار بشأن عقد الإيجار"),"lease.expiring" to listOf("Échéance du bail","Lease expiry","Gasirde sarɗi suudu","انتهاء عقد الإيجار"),"lease.changed" to listOf("Bail mis à jour","Lease updated","Sarɗi hesɗitinaandi","تم تحديث عقد الإيجار"),"lease.contract_available" to listOf("Contrat disponible","Contract available","Sarɗi ena heɓoo","العقد متاح"),"deposit.changed" to listOf("Caution mise à jour","Deposit updated","Ko reenaama hesɗitinaama","تم تحديث مبلغ الضمان"),"advance.changed" to listOf("Avance mise à jour","Advance updated","Yoɓde yeeso hesɗitinaande","تم تحديث الدفعة المقدمة"),"charge.rebilled" to listOf("Charge refacturée","Charge allocated","Njoɓdi hesɗitinaandi","تم تخصيص رسوم إضافية"),"maintenance.created" to listOf("Nouveau signalement","New maintenance request","Ɗaɓɓitannde moƴƴitugol hesere","طلب صيانة جديد"),"maintenance.assigned" to listOf("Intervention affectée","Work assigned","Golle hokkaaɗe","تم تعيين مهمة الصيانة"),"maintenance.updated" to listOf("Intervention mise à jour","Maintenance updated","Golle hesɗitinaaɗe","تم تحديث مهمة الصيانة"),"maintenance.quote_review" to listOf("Devis à examiner","Quote to review","Ƴeewto limgal njoɓdi","عرض سعر للمراجعة"),"mission.remote_status" to listOf("État de mission actualisé","Mission status updated","Ngonka golle hesɗitinaama","تم تحديث حالة المهمة"),"message.received" to listOf("Nouveau message","New message","Ɓatakuru hesere","رسالة جديدة"),"subscription.expiring" to listOf("Abonnement bientôt expiré","Subscription expiring","Abonma ena waawi gasude","الاشتراك على وشك الانتهاء"),"subscription.changed" to listOf("Abonnement mis à jour","Subscription updated","Abonma hesɗitinaama","تم تحديث الاشتراك"),"listing.changed" to listOf("Annonce mise à jour","Listing updated","Jeeyngol hesɗitinaangol","تم تحديث الإعلان"),"publication.review" to listOf("Publication à examiner","Publication to review","Ƴeewto jeeyngol","إعلان للمراجعة"),"referral.changed" to listOf("Parrainage mis à jour","Referral updated","Jokkondiral hesɗitinaangol","تم تحديث الإحالة"),"account.security" to listOf("Sécurité du compte","Account security","Kisal konte","أمان الحساب"),"tenant.membership" to listOf("Rattachement locataire","Tenant membership","Jokkondiral jooɗiiɗo","ارتباط المستأجر"),"associate.changed" to listOf("Participation ou versement actualisé","Share or payment updated","Geɓal walla yoɓde hesɗitinaande","تم تحديث الحصة أو الدفعة"),"supervision.assigned" to listOf("Nouvelle tâche affectée","New task assigned","Golle kese hokkaaɗe","تم تعيين مهمة جديدة"),"camera.health" to listOf("État de caméra modifié","Camera status changed","Ngonka kamera wayliima","تغيّرت حالة الكاميرا"),"camera.alert" to listOf("Alerte de sécurité","Security alert","Tintinol kisal","تنبيه أمني"),"camera.access" to listOf("Droit vidéo modifié","Video access changed","Yamiroore kamera wayliima","تم تعديل صلاحية الفيديو"),"support.created" to listOf("Nouvelle demande d'assistance","New support request","Ɗaɓɓitannde ballal hesere","طلب دعم جديد"),"support.reply" to listOf("Réponse du support","Support reply","Jaabawol ballal","رد من الدعم"),"support.status" to listOf("Demande d'assistance actualisée","Support request updated","Ɗaɓɓitannde ballal hesɗitinaande","تم تحديث طلب الدعم"),"backup.failed" to listOf("Sauvegarde à vérifier","Backup needs review","Ƴeewto danndugol","النسخ الاحتياطي يحتاج إلى مراجعة"))
private val faqRows=listOf(listOf("account","Comment accéder à mon compte ?","Utilisez votre identifiant LOYABLE. En cas de perte d'accès, demandez une récupération.","How do I access my account?","Use your LOYABLE ID. Request account recovery if access is lost.","Hol no mi naatata e konte am?","Huutoro innol LOYABLE maa. Ɗaɓɓu ballal so a waawataa naatude.","كيف أدخل إلى حسابي؟","استخدم معرّف LOYABLE واطلب استعادة الوصول عند الحاجة."),
listOf("rent","Comment déclarer un loyer ?","Déclarez le règlement avec sa preuve. Le bailleur contrôle et confirme le paiement.","How do I declare rent?","Submit the payment and its evidence. The landlord reviews and confirms it.","Hol no mi winndirta yoɓde suudu?","Neldu humpito yoɓde e seedamfaagu. Joom suudu ƴeewta yoɓde nde.","كيف أصرّح بدفع الإيجار؟","أرسل بيانات الدفع وإثباته، ثم يراجع المؤجر العملية ويؤكدها."),
listOf("subscription","Que se passe-t-il à l'expiration ?","Les fonctions de gestion et les annonces sont suspendues selon les droits. Le dossier locataire reste limité.","What happens at expiry?","Management and listings are suspended according to entitlements. Limited tenant dossier access remains.","Hol ko waɗata so abonma gasii?","Golle njiylawu e jeeyngol mbaawi dartude; jooɗiiɗo heɓata dosiye mum e keerol.","ماذا يحدث عند انتهاء الاشتراك؟","تتوقف وظائف الإدارة والإعلانات حسب الصلاحيات، ويبقى وصول المستأجر محدودًا."),
listOf("documents","Où trouver mon reçu ?","Consultez les documents de votre dossier. Un reçu est émis après confirmation.","Where is my receipt?","Open your dossier documents. A receipt is issued after confirmation.","Hol to mi heɓata seedamfaagu am?","Ƴeewto ɗerewol e dosiye maa. Ɗerewol heɓata caggal tabbitinol.","أين أجد إيصال الدفع؟","افتح مستندات ملفك. يصدر الإيصال بعد تأكيد الدفع."),
listOf("maintenance","Comment signaler une panne ?","Ouvrez le centre de maintenance de votre logement et décrivez le problème.","How do I report a fault?","Open your unit's maintenance centre and describe the issue.","Hol no mi humpitorta caɗeele?","Uddit nokkuure moƴƴitugol suudu maa, hollu caɗeele.","كيف أبلغ عن عطل؟","افتح مركز صيانة وحدتك واشرح المشكلة."),
listOf("camera","Mon équipement est-il compatible ?","Le modèle, le firmware et chaque capacité doivent être vérifiés. Une caméra hors ligne ne diffuse pas.","Is my equipment compatible?","The model, firmware and each capability must be verified. An offline camera cannot stream.","Kaɓirgol am ena yahda?","Ƴeewto model, firmware e baawɗe kaɓirgol. Kamera nde seŋaaki waawataa hollude.","هل جهازي متوافق؟","يجب التحقق من الطراز والبرنامج الثابت وكل وظيفة. الكاميرا غير المتصلة لا تبث."),
listOf("technical","Comment joindre le support ?","Créez une demande dans Assistance. Suivez son état et les réponses de l'agent.","How do I contact support?","Create a request in Support and follow its status and agent replies.","Hol no mi jokkondirta e ballal?","Sos ɗaɓɓitannde e ballal, rewindo jaabawol.","كيف أتواصل مع الدعم؟","أنشئ طلبًا في قسم الدعم وتابع حالته وردود الموظف."))
private val locales=listOf("fr","en","ff-CM","ar")
private fun data(vararg p:Pair<String,Any?>)=JSONObject().apply{p.forEach{put(it.first,it.second?:JSONObject.NULL)}}
private fun JSONObject.rows():List<JSONObject>{val a=getJSONArray("rows");return (0 until a.length()).map{a.getJSONObject(it)}}
private fun eventId()=UUID.randomUUID().toString()
@Composable internal fun LoyableFaq(locale:String,standalone:Boolean=false){
 val t=words.getValue(locale);val idx=locales.indexOf(locale);var open by remember{mutableStateOf(false)};var q by remember{mutableStateOf("")}
 if(!standalone)TextButton(onClick={open=!open}){Text(t[2])};if(standalone||open){OutlinedTextField(q,{q=it},label={Text(t[16])},modifier=Modifier.fillMaxWidth().testTag("living-faq-search"))
 faqRows.filter{q.isBlank()||(it[1+idx*2]+" "+it[2+idx*2]).contains(q,true)}.forEach{r->var show by remember(r[0]){mutableStateOf(false)};TextButton(onClick={show=!show}){Text(r[1+idx*2])};if(show)Text(r[2+idx*2])}}
}
@Composable internal fun LoyableTransverse(api:LoyableAuth,s:NativeSession,locale:String,tabIds:Set<String>?=null,showLocaleSetting:Boolean=true,notificationEpoch:Int=0,secondaryRequest:Pair<String,Int>?=null,directTab:String?=null){
 val t=words.getValue(locale);val scope=rememberCoroutineScope();var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};var selectedTab by remember{mutableStateOf("")};val tab=directTab?:selectedTab
 LaunchedEffect(notificationEpoch){if(notificationEpoch>0&&(tabIds==null||"notifications" in tabIds))selectedTab="notifications"}
 suspend fun call(op:String,input:JSONObject=JSONObject())=withContext(Dispatchers.IO){if(op.startsWith("n5_"))api.b5Page(s,op,input)else api.transverse(s,op,input)}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;error="";scope.launch{try{block()}catch(e:CancellationException){throw e}catch(e:Exception){error=t[7]}finally{busy=false}}}
 val tabs=mutableListOf("notifications" to t[0],"support" to t[1],"faq" to t[2]);if(s.role in setOf("owner","manager","concierge"))tabs.add("security" to t[3]);if(s.role in setOf("tenant","owner","manager","concierge","publisher","support"))tabs.add("archive" to t[21])
 if(s.role=="owner")tabs.add("backup" to (if(locale=="ar")"النسخ الاحتياطي" else if(locale=="en")"Profile — Backup" else if(locale=="ff-CM")"Heftinirde — Danndugol" else "Profil — Sauvegarde"))
 if(s.role=="owner")tabs.add("assistant" to (if(locale=="ar")"المساعد العقاري" else if(locale=="en")"Property assistant" else if(locale=="ff-CM")"Ballal cuudi" else "Assistant immobilier"))
 LaunchedEffect(secondaryRequest){val id=secondaryRequest?.first;if(id!=null&&tabs.any{it.first==id}&&(tabIds==null||id in tabIds))selectedTab=id}
 if(directTab!=null)require(tabs.any{it.first==directTab}&&(tabIds==null||directTab in tabIds))
 if(directTab==null)LivingDestinationGrid(tabs.filter{(id,_)->tabIds==null||id in tabIds}){ (id,label),tile ->
  LivingChoice(label,tab==id,!busy,{selectedTab=if(tab==id)"" else id},tile.testTag("living-workspace-destination-"+id))
 }
 if(showLocaleSetting)TextButton(enabled=!busy,onClick={run{call("n6_locale_set",data("locale" to locale))}}){Text(t[5]+" · "+t[25])}
 when(tab){
 "backup"->key(s){OwnerBackupPanel(api,s,locale)}
 "assistant"->OwnerInsightPanel(api,s,locale)
 "faq"->LoyableFaq(locale,standalone=directTab=="faq")
 "notifications"->key(tab){
 var rows by remember{mutableStateOf(emptyList<JSONObject>())};var count by remember{mutableIntStateOf(0)};var offset by remember{mutableIntStateOf(0)};var archived by remember{mutableStateOf(false)};var push by remember{mutableStateOf(true)};var start by remember{mutableStateOf("")};var end by remember{mutableStateOf("")}
 suspend fun load(){val d=call("n6_notification_list",data("offset" to offset,"archived" to archived));rows=d.rows();count=d.getInt("unread")}
 LaunchedEffect(Unit){run{load();val p=call("n6_notification_preferences");push=p.optBoolean("push_enabled",true);start=p.optString("quiet_start","").takeIf{it!="null"}?.take(5).orEmpty();end=p.optString("quiet_end","").takeIf{it!="null"}?.take(5).orEmpty()}}
 LivingSectionTitle(t[0]+" ("+count+")",compact=true);Button(enabled=!busy,onClick={run{load()}},modifier=Modifier.testTag("living-notification-refresh")){Text(t[4])}
 Row{Checkbox(checked=archived,onCheckedChange={archived=it;offset=0;run{load()}});Text(t[13])}
 rows.forEach{x->key(x.getString("id")){Text(notificationTitles[x.optString("kind")]?.get(locales.indexOf(locale))?:t[0]);Text(x.optString("created_at"));if(x.isNull("read_at"))TextButton(enabled=!busy,onClick={run{call("n6_notification_read",data("event_id" to x.getString("id")));load()}}){Text(t[12])};if(x.isNull("archived_at"))TextButton(enabled=!busy,onClick={run{call("n6_notification_archive",data("event_id" to x.getString("id")));load()}}){Text(t[13])}}}
 if(offset>0)TextButton(enabled=!busy,onClick={offset=(offset-100).coerceAtLeast(0);run{load()}}){Text("‹")}
 if(rows.size==100)TextButton(enabled=!busy,onClick={offset+=100;run{load()}}){Text("›")}
 LoyablePushRegistration(api,s,locale);Row{Checkbox(checked=push,onCheckedChange={push=it});Text(t[14])};OutlinedTextField(start,{start=it.take(5)},label={Text(t[15]+" · HH:mm")});OutlinedTextField(end,{end=it.take(5)},label={Text(t[15]+" · HH:mm")})
 Button(enabled=!busy&&start.isBlank()==end.isBlank(),onClick={run{call("n6_notification_preferences",data("push_enabled" to push,"quiet_start" to start.ifBlank{null},"quiet_end" to end.ifBlank{null}))}}){Text(t[5])}
 }
 "support"->key(tab){
 var rows by remember{mutableStateOf(emptyList<JSONObject>())}
 var selected by remember{mutableStateOf("")}
 var messages by remember{mutableStateOf(emptyList<JSONObject>())}
 var category by remember{mutableStateOf("account")}
 var subject by remember{mutableStateOf("")}
 var draftMessage by remember{mutableStateOf("")}
 var reply by remember{mutableStateOf("")}
 var internal by remember{mutableStateOf(false)}
 var activeCall by remember{mutableStateOf<JSONObject?>(null)}
 var loaded by remember{mutableStateOf(false)}
 var listError by remember{mutableStateOf(false)}
 var threadError by remember{mutableStateOf(false)}
 var created by remember{mutableStateOf(false)}
 var createAttempt by remember{mutableStateOf<Pair<String,String>?>(null)}
 var replyAttempt by remember{mutableStateOf<Pair<String,String>?>(null)}
 val supportCopy=when(locale){
  "en"->listOf("Your requests","No requests yet","Couldn’t load requests","Couldn’t load this discussion","Request created","Back to requests")
  "ar"->listOf("طلباتك","لا توجد طلبات بعد","تعذر تحميل الطلبات","تعذر تحميل المحادثة","تم إنشاء الطلب","العودة إلى الطلبات")
  "ff-CM"->listOf("Ɗaɓɓitanɗe maa","Alaa ɗaɓɓitannde","Ɗaɓɓitanɗe keɓaaka","Haaldude heɓotaako","Ɗaɓɓitannde sosaama","Rutto e ɗaɓɓitanɗe")
  else->listOf("Mes demandes","Aucune demande pour le moment","Impossible de charger les demandes","Impossible de charger cet échange","Demande créée","Retour aux demandes")
 }
 suspend fun load(){
  listError=false
  try{rows=call("n6_support_list").rows();loaded=true}
  catch(e:CancellationException){throw e}
  catch(_:Exception){listError=true}
 }
 suspend fun thread(id:String){
  if(selected!=id){messages=emptyList();activeCall=null;reply="";internal=false;replyAttempt=null}
  selected=id;threadError=false
  try{messages=call("n6_support_messages",data("ticket_id" to id)).rows()}
  catch(e:CancellationException){throw e}
  catch(_:Exception){threadError=true;return}
  try{activeCall=call("n6_call_list",data("ticket_id" to id)).rows().firstOrNull()}
  catch(e:CancellationException){throw e}
  catch(_:Exception){activeCall=null}
 }
 LaunchedEffect(Unit){run{load()}}
 LaunchedEffect(selected){if(selected.isNotBlank()){while(true){kotlinx.coroutines.delay(6000);try{val id=selected;val d=call("n6_call_list",data("ticket_id" to id)).rows().firstOrNull();if(selected==id)activeCall=d}catch(e:CancellationException){throw e}catch(_:Exception){activeCall=null}}}}
 if(busy&&!loaded)LivingListSkeleton()
 if(listError)Text(supportCopy[2],Modifier.testTag("living-support-list-error"),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.error)
 TextButton(enabled=!busy,onClick={run{load();if(selected.isNotBlank())thread(selected)}},modifier=Modifier.heightIn(min=48.dp).testTag("living-support-refresh")){Text(t[4])}
 if(created)Text(supportCopy[4],Modifier.testTag("living-support-created"),style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.primary)
 if(s.role!="support"){
 val categoryIds=listOf("account","rent","subscription","documents","maintenance","camera","technical")
 val categoryLabels=when(locale){
  "en"->listOf("Account","Rent","Subscription","Documents","Maintenance","Camera","Technical")
  "ar"->listOf("الحساب","الإيجار","الاشتراك","المستندات","الصيانة","الكاميرا","الدعم التقني")
  "ff-CM"->listOf("Konte","Njoɓdi","Abonnema","Ɗereeji","Moƴƴitugol","Kamera","Ballal")
  else->listOf("Compte","Loyer","Abonnement","Documents","Maintenance","Caméra","Technique")
 }
 var categoryOpen by remember{mutableStateOf(false)}
 Box(Modifier.fillMaxWidth()){
  OutlinedButton(onClick={categoryOpen=true},modifier=Modifier.fillMaxWidth().testTag("living-support-category")){Text(t[33]+ " : "+categoryLabels[categoryIds.indexOf(category)])}
  DropdownMenu(expanded=categoryOpen,onDismissRequest={categoryOpen=false}){
   categoryIds.forEachIndexed{i,id->DropdownMenuItem(text={Text(categoryLabels[i])},onClick={category=id;categoryOpen=false})}
  }
 }
 OutlinedTextField(subject,{subject=it.take(160)},label={Text(t[8])},modifier=Modifier.fillMaxWidth().testTag("living-support-subject"));OutlinedTextField(draftMessage,{draftMessage=it.take(4000)},label={Text(t[9])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("living-support-message"))
 Button(enabled=!busy&&subject.trim().length>=3&&draftMessage.isNotBlank(),onClick={run{
  created=false
  val key=org.json.JSONArray(listOf(category,subject,draftMessage)).toString()
  val id=createAttempt?.takeIf{it.first==key}?.second?:eventId().also{createAttempt=key to it}
  val d=call("n6_support_create",data("event_id" to id,"category" to category,"subject" to subject,"message" to draftMessage))
  val ticket=d.getString("id")
  createAttempt=null;subject="";draftMessage="";created=true
  load();thread(ticket)
 }},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(t[11])}
 }
 LivingSectionTitle(if(s.role=="support")when(locale){"en"->"Requests";"ar"->"الطلبات";"ff-CM"->"Ɗaɓɓitanɗe";else->"Demandes"} else supportCopy[0],compact=true)
 if(loaded&&!listError&&rows.isEmpty())Text(supportCopy[1],Modifier.testTag("living-support-empty"),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
 rows.forEach{x->TextButton(enabled=!busy,onClick={run{thread(x.getString("id"))}}){Text(x.optString("subject")+" · "+x.optString("state"))};Text(if(locale=="ar"){if(x.isNull("central_ref")||x.optString("central_ref").isBlank())"بانتظار تأكيد NAXA" else "تم الاستلام لدى NAXA"}else if(locale=="en"){if(x.isNull("central_ref")||x.optString("central_ref").isBlank())"Awaiting NAXA acknowledgement" else "Received by NAXA"}else{if(x.isNull("central_ref")||x.optString("central_ref").isBlank())"En attente de confirmation NAXA" else "Reçu par NAXA"});if(s.role=="support"&&x.optString("state")=="open")TextButton(enabled=!busy,onClick={run{call("n6_support_claim",data("ticket_id" to x.getString("id")));load();thread(x.getString("id"))}}){Text(t[31])}}
 if(selected.isNotBlank())key(selected){
 TextButton(enabled=!busy,onClick={selected="";messages=emptyList();activeCall=null;reply="";internal=false;replyAttempt=null},modifier=Modifier.heightIn(min=48.dp)){Text(supportCopy[5])}
 if(threadError)Text(supportCopy[3],Modifier.testTag("living-support-thread-error"),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.error)
 LoyableAttachments(api,s,locale,"support_attachment",selected);messages.forEach{m->LivingRecord{Text(m.optString("body"));Text(m.optString("created_at")+(if(m.optBoolean("internal"))" 🔒" else ""),style=MaterialTheme.typography.labelSmall)}};OutlinedTextField(reply,{reply=it.take(4000)},label={Text(t[9])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("living-support-reply"));if(s.role=="support")Row{Checkbox(checked=internal,onCheckedChange={internal=it},enabled=!busy);Text("🔒")}
 Button(enabled=!busy&&reply.isNotBlank(),onClick={run{
  val key=org.json.JSONArray(listOf(selected,reply,internal)).toString()
  val id=replyAttempt?.takeIf{it.first==key}?.second?:eventId().also{replyAttempt=key to it}
  call("n6_support_reply",data("event_id" to id,"ticket_id" to selected,"message" to reply,"internal" to internal))
  replyAttempt=null;reply="";thread(selected);load()
 }}){Text(t[10])}
 if(s.role!="support")TextButton(enabled=!busy,onClick={run{activeCall=call("n6_call_request",data("event_id" to eventId(),"ticket_id" to selected))}}){Text(t[18])}
 activeCall?.let{c->if(c.optString("state") in setOf("accepted","connected"))key(c.getString("id")){LoyableSupportMedia(api,s,c.getString("id"),locale)};Text(c.optString("state"));TextButton(enabled=!busy,onClick={run{activeCall=call("n6_call_get",data("call_id" to c.getString("id")))}}){Text(t[4])};if(s.role=="support"&&c.optString("state")=="requested"){TextButton(enabled=!busy,onClick={run{activeCall=call("n6_call_transition",data("call_id" to c.getString("id"),"action" to "accept"))}}){Text(t[31])};TextButton(enabled=!busy,onClick={run{activeCall=call("n6_call_transition",data("call_id" to c.getString("id"),"action" to "decline"))}}){Text(t[17])}};if(s.role!="support"&&c.optString("state") in setOf("requested","accepted","connected"))TextButton(enabled=!busy,onClick={run{activeCall=call("n6_call_transition",data("call_id" to c.getString("id"),"action" to if(c.optString("state")=="connected")"end" else "cancel"))}}){Text(t[17])}}
 }
 }
 "security"->key(tab){
 var rows by remember{mutableStateOf(emptyList<JSONObject>())};var history by remember{mutableStateOf(emptyList<JSONObject>())};var site by remember{mutableStateOf("")};var label by remember{mutableStateOf("")};var confirmed by remember{mutableStateOf(false)};var secret by remember{mutableStateOf("")};var historyLink by remember{mutableStateOf("")};var playing by remember{mutableStateOf("")};var replay by remember{mutableStateOf<String?>(null)};var pending by remember{mutableStateOf(emptyList<JSONObject>())};var gateways by remember{mutableStateOf(emptyList<JSONObject>())};var camera by remember{mutableStateOf("")};var gatewayId by remember{mutableStateOf("")};var cameraLabel by remember{mutableStateOf("")};var protocol by remember{mutableStateOf("onvif")};var zone by remember{mutableStateOf("entrance")}
 suspend fun load(){rows=call("n6_camera_inventory").rows();if(s.role=="owner"){pending=call("n6_camera_pending").rows();gateways=call("n6_gateway_list").rows()}}
 LaunchedEffect(Unit){run{load()}}
 Button(enabled=!busy,onClick={run{load()}}){Text(t[4])}
 if(s.role=="owner"){s.sites.forEach{x->TextButton(onClick={site=x.id}){Text(x.name+if(site==x.id)" ✓" else "")}};OutlinedTextField(label,{label=it.take(100)},label={Text(t[26])},modifier=Modifier.fillMaxWidth().testTag("living-security-gateway"));Row{Checkbox(checked=confirmed,onCheckedChange={confirmed=it});Text(if(locale=="ar")"المناطق المشتركة فقط" else if(locale=="en")"Common areas only" else "Espaces communs uniquement")};Button(enabled=!busy&&site.isNotBlank()&&label.isNotBlank()&&confirmed,onClick={run{val d=call("n6_gateway_enroll",data("event_id" to eventId(),"site_id" to site,"label" to label,"privacy_approved" to true));secret=d.getString("id")+" · "+d.getString("enrollment_secret");confirmed=false}}){Text(t[26])};if(secret.isNotBlank()){Text(secret);TextButton(onClick={secret=""}){Text(t[17])}}}
 if(s.role=="owner"){pending.forEach{x->TextButton(onClick={camera=x.getString("id");gatewayId=""}){Text(x.optString("camera_id")+if(camera==x.getString("id"))" ✓" else "")}};gateways.filter{x->x.optBoolean("active")&&x.optString("site_id")==pending.find{it.optString("id")==camera}?.optString("site_id")}.forEach{x->TextButton(onClick={gatewayId=x.getString("id")}){Text(x.optString("label")+if(gatewayId==x.getString("id"))" ✓" else "")}};OutlinedTextField(cameraLabel,{cameraLabel=it.take(120)},label={Text(t[27])});listOf("onvif","rtsp","rtsps","nvr_channel","analog_encoder","https_api","vendor_sdk","cloud_api").forEach{x->TextButton(onClick={protocol=x}){Text(x+if(protocol==x)" ✓" else "")}};listOf("entrance","parking","corridor","common_area","perimeter").forEach{x->TextButton(onClick={zone=x}){Text(x+if(zone==x)" ✓" else "")}};Row{Checkbox(checked=confirmed,onCheckedChange={confirmed=it});Text(t[31])};Button(enabled=!busy&&camera.isNotBlank()&&gatewayId.isNotBlank()&&cameraLabel.isNotBlank()&&confirmed,onClick={run{call("n6_camera_register",data("link_id" to camera,"gateway_id" to gatewayId,"label" to cameraLabel,"zone" to zone,"protocol" to protocol,"privacy_approved" to true));confirmed=false;load()}}){Text(t[5])}}
 rows.forEach{x->Text(x.optString("label")+" · "+x.optString("state"));if(x.optString("state") in setOf("connected","limited")&&x.optJSONArray("capabilities")?.toString()?.contains("\"live\"")==true)TextButton(onClick={playing=x.getString("id");replay=null}){Text(t[29])};TextButton(enabled=!busy,onClick={run{historyLink=x.getString("id");history=call("n6_camera_history",data("link_id" to historyLink)).rows()}}){Text(t[28])}};history.forEach{x->Text(x.optString("starts_at")+" — "+x.optString("ends_at"));if(!x.isNull("stored_at"))TextButton(onClick={playing=historyLink;replay=x.getString("id")}){Text(t[30])}};if(playing.isNotBlank()){key(playing,replay){LoyableVideo(api,s,playing,replay,locale)};TextButton(onClick={playing="";replay=null}){Text(t[17])}}
 }
 "archive"->key(tab){
 var rows by remember{mutableStateOf(emptyList<JSONObject>())};var kind by remember{mutableStateOf(if(s.role=="owner"||s.role=="publisher")"listing_photo" else "maintenance_proof")};var selected by remember{mutableStateOf("")};var expense by remember{mutableStateOf("")}
 val op=when(s.role){"tenant"->"n6_tenant_archive";"support"->"n6_publication_export";else->when(kind){"listing_photo"->if(s.role=="publisher")"n5_assisted_listing_list" else "n5_listing_list";"message_attachment"->"n5_conversation_list";else->"n5_maintenance_inbox"}}
 if(s.role in setOf("owner","manager","concierge","publisher")){val choices=when(s.role){"owner"->listOf("listing_photo","maintenance_proof","message_attachment");"publisher"->listOf("listing_photo");"manager"->listOf("maintenance_proof","message_attachment");else->listOf("maintenance_proof")};choices.forEach{x->TextButton(onClick={kind=x;rows=emptyList();selected=""}){Text(x)}}}
 Button(enabled=!busy,onClick={run{rows=call(op).rows()}},modifier=Modifier.testTag("living-archive-refresh")){Text(t[4])}
 rows.forEach{x->Text(x.optString("title",x.optString("kind",x.optString("external_landlord_ref",x.optString("id")))));if(x.has("lookup_id"))Text(x.optString("issued_at"));if(s.role=="support")Text(x.optString("amount")+" FCFA");if(s.role in setOf("owner","manager","concierge","publisher"))TextButton(onClick={selected=x.optString("id")}){Text(t[24])}}
 if(selected.isNotBlank()&&kind=="maintenance_proof"&&s.role in setOf("owner","manager")){OutlinedTextField(expense,{expense=it},label={Text(t[21])});Button(enabled=!busy&&expense.isNotBlank(),onClick={run{call("n6_maintenance_expense_link",data("request_id" to selected,"expense_id" to expense));expense=""}}){Text(t[5])}}
 if(selected.isNotBlank())LoyableAttachments(api,s,locale,kind,selected)
 }
 }
 if(error.isNotBlank())Text(error,color=MaterialTheme.colorScheme.error)
}
