package cm.naxa.loyable
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.activity.compose.PredictiveBackHandler
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.*
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.compose.ui.window.SecureFlagPolicy
import kotlin.math.roundToInt
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID

private data class B5Option(val value:String,val fr:String,val en:String)
private data class B5Field(val key:String,val fr:String,val en:String,val kind:String,val options:List<B5Option>)
private data class B5Action(val op:String,val fr:String,val en:String,val fields:List<B5Field>,val selected:Boolean)
private data class B5Page(val id:String,val fr:String,val en:String,val desc:String,val de:String,val roles:Set<String>,val op:String,val filters:List<B5Field>,val columns:List<Triple<String,String,String>>,val actions:List<B5Action>)
private val b5Pages=listOf(
 B5Page("market","Marketplace immobilière","Property marketplace","Rechercher un bien disponible, sans publier de coordonnées privées.","Search available properties without exposing private addresses.",setOf("owner","tenant","manager","publisher","support"),"n5_marketplace_search",listOf(B5Field("city","Ville","City","text",listOf()),B5Field("neighborhood","Quartier / zone approximative","Neighborhood / approximate area","text",listOf()),B5Field("property_type","Type de bien","Property type","text",listOf()),B5Field("max_rent","Loyer maximum (FCFA)","Maximum rent (XAF)","number",listOf()),B5Field("max_caution","Caution maximum (FCFA)","Maximum deposit (XAF)","number",listOf()),B5Field("query","Mot-clé","Keyword","text",listOf()),B5Field("latitude","Latitude approximative (facultatif)","Approximate latitude (optional)","text",listOf()),B5Field("longitude","Longitude approximative (facultatif)","Approximate longitude (optional)","text",listOf()),B5Field("radius_km","Rayon de recherche (km)","Search radius (km)","number",listOf())),listOf(Triple("title","Annonce","Listing"),Triple("city","Ville","City"),Triple("neighborhood","Quartier","Neighborhood"),Triple("property_type","Type","Type"),Triple("rent","Loyer (FCFA)","Rent (XAF)"),Triple("caution","Caution (FCFA)","Deposit (XAF)"),Triple("advance_months","Mois d’avance","Advance months"),Triple("availability","Disponibilité","Availability"),Triple("description","Description","Description"),Triple("distance_km","Distance approximative (km)","Approximate distance (km)")),listOf()),
 B5Page("listings","Mes annonces immobilières","My property listings","Créer un brouillon, publier volontairement ou retirer une annonce. La visibilité dépend du serveur.","Create drafts, publish deliberately or withdraw. Visibility is controlled by the server.",setOf("owner"),"n5_listing_list",listOf(),listOf(Triple("title","Annonce","Listing"),Triple("city","Ville","City"),Triple("state","État","Status"),Triple("visibility","Visibilité","Visibility")),listOf(B5Action("n5_listing_create","Créer un brouillon","Create draft",listOf(B5Field("unit_id","Référence du logement","Property reference","text",listOf()),B5Field("title","Titre","Title","text",listOf()),B5Field("description","Description publique","Public description","long",listOf()),B5Field("city","Ville","City","text",listOf()),B5Field("neighborhood","Quartier / zone approximative","Neighborhood / approximate area","text",listOf()),B5Field("property_type","Type de bien","Property type","text",listOf()),B5Field("rent","Loyer (FCFA)","Rent (XAF)","number",listOf())),false),B5Action("n5_listing_publish","Publier","Publish",listOf(),true),B5Action("n5_listing_withdraw","Retirer","Withdraw",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true))),
 B5Page("assisted","Publications assistées","Assisted listings","Publication non-partenaire : durée, validation et preuve de règlement distinctes de l’abonnement.","Non-partner listings: duration, approval and payment evidence separate from subscriptions.",setOf("publisher","support"),"n5_assisted_listing_list",listOf(),listOf(Triple("title","Annonce","Listing"),Triple("city","Ville","City"),Triple("state","État","Status"),Triple("expires_at","Échéance","Expiry")),listOf(B5Action("n5_assisted_listing_create","Créer un dossier","Create record",listOf(B5Field("title","Titre","Title","text",listOf()),B5Field("description","Description publique","Public description","long",listOf()),B5Field("city","Ville","City","text",listOf()),B5Field("neighborhood","Quartier / zone approximative","Neighborhood / approximate area","text",listOf()),B5Field("duration_days","Durée (jours)","Duration (days)","number",listOf()),B5Field("rent","Loyer (FCFA)","Rent (XAF)","number",listOf()),B5Field("property_type","Type de bien","Property type","text",listOf())),false),B5Action("n5_assisted_listing_submit","Soumettre à validation","Submit for review",listOf(),true),B5Action("n5_assisted_listing_withdraw","Retirer","Withdraw",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_assisted_listing_activate","Valider et publier pour deux mois","Approve and publish for two months",listOf(B5Field("settlement_id","Référence du règlement déclaré","Declared settlement reference","text",listOf()),B5Field("external_landlord_ref","Référence bailleur externe","External landlord reference","text",listOf()),B5Field("note","Justification du contrôle","Review justification","long",listOf()),B5Field("manual_tariff_review","Contrôle manuel du tarif effectué","Manual tariff review completed","select",listOf(B5Option("true","Oui, contrôle effectué","Yes, reviewed")))),true))),
 B5Page("geo","Recherche de prestataires","Provider search","Réparation et Menuiserie seulement. Recherche par ville sans GPS obligatoire ; distance uniquement si connue.","Repair and carpentry only. Search by city without mandatory GPS; distance only when known.",setOf("owner","manager"),"n5_provider_search",listOf(B5Field("category","Catégorie","Category","select",listOf(B5Option("repair","Réparation","Repair"),B5Option("carpentry","Menuiserie","Carpentry"))),B5Field("city","Ville","City","text",listOf()),B5Field("neighborhood","Quartier / zone approximative","Neighborhood / approximate area","text",listOf()),B5Field("specialty","Spécialité","Specialty","text",listOf()),B5Field("available_on","Date souhaitée","Preferred date","date",listOf()),B5Field("latitude","Latitude approximative (facultatif)","Approximate latitude (optional)","text",listOf()),B5Field("longitude","Longitude approximative (facultatif)","Approximate longitude (optional)","text",listOf()),B5Field("radius_km","Rayon de recherche (km)","Search radius (km)","number",listOf())),listOf(Triple("name","Prestataire","Provider"),Triple("category","Catégorie","Category"),Triple("city","Ville","City"),Triple("specialty","Spécialité","Specialty"),Triple("availability","Disponibilité","Availability"),Triple("distance_km","Distance approximative (km)","Approximate distance (km)")),listOf()),
 B5Page("maintenance","Centre de maintenance","Maintenance center","Trier, affecter, examiner les devis, suivre les interventions et contrôler la clôture.","Triage, assign, review quotes, track work and control closure.",setOf("owner","manager","concierge"),"n5_maintenance_inbox",listOf(),listOf(Triple("title","Signalement","Report"),Triple("unit","Logement","Property"),Triple("description","Description","Description"),Triple("state","État","Status"),Triple("priority","Priorité","Priority"),Triple("quote_amount","Devis (FCFA)","Quote (XAF)"),Triple("quote_id","Référence du devis","Quote reference")),listOf(B5Action("n5_maintenance_triage","Qualifier","Triage",listOf(B5Field("priority","Priorité","Priority","select",listOf(B5Option("low","Faible","Low"),B5Option("normal","Normale","Normal"),B5Option("urgent","Urgente","Urgent"),B5Option("critical","Critique","Critical"))),B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_clarify","Demander des précisions","Request clarification",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_assign","Affecter en interne","Assign internally",listOf(B5Field("assignee_id","Référence du collaborateur","Staff reference","text",listOf()),B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_start","Commencer l’intervention interne","Start internal work",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_complete","Terminer l’intervention interne","Complete internal work",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_quote_approve","Approuver le devis","Approve quote",listOf(B5Field("quote_id","Référence du devis","Quote reference","text",listOf()),B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_quote_revise","Demander une révision","Request revision",listOf(B5Field("quote_id","Référence du devis","Quote reference","text",listOf()),B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_rework","Demander une reprise","Request rework",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_maintenance_close","Valider et clôturer","Approve and close",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true))),
 B5Page("missions","Missions prestataires","Provider work orders","Inviter ou publier volontairement une demande qualifiée. Aucun envoi automatique.","Invite or deliberately publish a qualified request. No automatic sending.",setOf("owner","manager"),"n5_mission_list",listOf(),listOf(Triple("title","Mission","Work order"),Triple("category","Catégorie","Category"),Triple("city","Ville","City"),Triple("state","État","Status"),Triple("acknowledged_at","Accusé serveur","Server acknowledgement")),listOf(B5Action("n5_mission_draft","Préparer un ordre","Prepare work order",listOf(B5Field("request_id","Référence du signalement","Report reference","text",listOf()),B5Field("category","Catégorie","Category","select",listOf(B5Option("repair","Réparation","Repair"),B5Option("carpentry","Menuiserie","Carpentry"))),B5Field("city","Ville","City","text",listOf()),B5Field("neighborhood","Quartier / zone approximative","Neighborhood / approximate area","text",listOf()),B5Field("description","Description technique anonymisée","Anonymized technical description","long",listOf())),false),B5Action("n5_mission_invite","Inviter un prestataire","Invite provider",listOf(B5Field("provider_id","Référence prestataire","Provider reference","text",listOf()),B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_mission_publish","Publier aux prestataires","Publish to providers",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_mission_withdraw","Retirer la mission","Withdraw work order",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true))),
 B5Page("messages","Messagerie de mission","Work order messages","Échanges privés par mission autorisée. Les statuts d’envoi et de lecture viennent du serveur.","Private communication per authorized order. Delivery and read status come from the server.",setOf("owner","manager"),"n5_conversation_list",listOf(),listOf(Triple("title","Conversation","Conversation"),Triple("state","État","Status"),Triple("last_message","Dernier message","Last message"),Triple("unread_count","Non lus","Unread"),Triple("last_message_state","État du dernier message","Last message status")),listOf(B5Action("n5_message_send","Envoyer un message","Send message",listOf(B5Field("message","Message","Message","long",listOf())),true),B5Action("n5_message_read","Marquer comme lu","Mark as read",listOf(),true))),
 B5Page("cameras","Vidéosurveillance NAXA SECURITY","NAXA SECURITY cameras","Consulter les associations autorisées et leur état réel. Aucun flux ou accès n’est simulé.","View authorized links and their actual status. No feed or access is simulated.",setOf("owner","manager"),"n5_camera_list",listOf(),listOf(Triple("name","Caméra","Camera"),Triple("site","Site","Site"),Triple("state","État","Status"),Triple("last_seen_at","Dernier contact","Last seen")),listOf(B5Action("n5_camera_link","Associer une caméra","Link camera",listOf(B5Field("site_id","Référence site","Site reference","text",listOf()),B5Field("camera_id","Référence caméra NAXA SECURITY","NAXA SECURITY camera reference","text",listOf())),false),B5Action("n5_camera_unlink","Révoquer l’association","Revoke link",listOf(B5Field("note","Motif / précisions","Reason / details","long",listOf())),true),B5Action("n5_camera_grant","Autoriser un responsable","Grant manager access",listOf(B5Field("account_id","Référence du responsable","Manager reference","text",listOf())),true),B5Action("n5_camera_revoke_grant","Retirer le droit vidéo","Revoke video access",listOf(B5Field("account_id","Référence du responsable","Manager reference","text",listOf())),true))),
 B5Page("settlements","Règlements externes des publications","External listing settlements","Déclaration interne NAXA. Aucun encaissement bancaire ni calcul automatique du quota.","Internal NAXA declaration. No bank settlement or automatic quota billing.",setOf("support"),"n5_assisted_listing_settlements",listOf(),listOf(Triple("id","Référence du règlement","Settlement reference"),Triple("external_landlord_ref","Bailleur externe","External landlord"),Triple("payment_reference","Référence externe","External reference"),Triple("amount","Montant déclaré (FCFA)","Declared amount (XAF)"),Triple("approved_publications","Quota validé manuellement","Manually reviewed quota"),Triple("declared_on","Date du règlement déclaré","Declared date"),Triple("channel","Canal","Channel")),listOf(B5Action("n5_assisted_listing_declare_payment","Déclarer le règlement externe","Declare external payment",listOf(B5Field("external_landlord_ref","Référence bailleur externe","External landlord reference","text",listOf()),B5Field("payment_reference","Référence du règlement externe","External payment reference","text",listOf()),B5Field("amount","Montant déclaré (FCFA)","Declared amount (XAF)","number",listOf()),B5Field("approved_publications","Nombre de publications validées manuellement","Manually approved publication count","number",listOf()),B5Field("declared_on","Date du règlement déclaré","Declared date","date",listOf()),B5Field("channel","Canal","Channel","select",listOf(B5Option("cash","Espèces","Cash"),B5Option("mtn_momo","MTN MoMo","MTN MoMo"),B5Option("orange_money","Orange Money","Orange Money"),B5Option("bank","Banque","Bank"),B5Option("other","Autre","Other"))),B5Field("note","Justification du contrôle","Review justification","long",listOf())),false)))
)
private val b5Arabic=mapOf("Property marketplace" to "سوق العقارات",
"Search available properties without exposing private addresses." to "ابحث عن العقارات المتاحة دون كشف العناوين الخاصة.",
"City" to "المدينة",
"Neighborhood / approximate area" to "الحي / المنطقة التقريبية",
"Property type" to "نوع العقار",
"Maximum rent (XAF)" to "الحد الأقصى للإيجار (XAF)",
"Maximum deposit (XAF)" to "الحد الأقصى للتأمين (XAF)",
"Keyword" to "كلمة البحث",
"Deposit (XAF)" to "التأمين (XAF)",
"Advance months" to "أشهر الدفع المسبق",
"Approximate latitude (optional)" to "خط العرض التقريبي (اختياري)",
"Approximate longitude (optional)" to "خط الطول التقريبي (اختياري)",
"Search radius (km)" to "نطاق البحث (كم)",
"Listing" to "الإعلان",
"Neighborhood" to "الحي",
"Type" to "النوع",
"Rent (XAF)" to "الإيجار (XAF)",
"Availability" to "التوفر",
"Description" to "الوصف",
"Approximate distance (km)" to "المسافة التقريبية (كم)",
"My property listings" to "إعلاناتي العقارية",
"Create drafts, publish deliberately or withdraw. Visibility is controlled by the server." to "أنشئ مسودات وانشرها أو اسحبها بإرادتك. يتحكم الخادم في ظهورها.",
"Status" to "الحالة",
"Visibility" to "الظهور",
"Create draft" to "إنشاء مسودة",
"Property reference" to "مرجع العقار",
"Title" to "العنوان",
"Public description" to "الوصف العام",
"Publish" to "نشر",
"Withdraw" to "سحب",
"Reason / details" to "السبب / التفاصيل",
"Assisted listings" to "الإعلانات بمساعدة",
"Non-partner listings: duration, approval and payment evidence separate from subscriptions." to "إعلانات غير الشركاء: المدة والموافقة وإثبات الدفع منفصلة عن الاشتراك.",
"Expiry" to "انتهاء الصلاحية",
"Create record" to "إنشاء سجل",
"Duration (days)" to "المدة (أيام)",
"Submit for review" to "إرسال للمراجعة",
"Approve and publish for two months" to "اعتماد ونشر لمدة شهرين",
"Declared settlement reference" to "مرجع التسوية المصرح بها",
"External landlord reference" to "مرجع المؤجر الخارجي",
"Review justification" to "تبرير المراجعة",
"Manual tariff review completed" to "اكتملت مراجعة التعرفة يدويًا",
"Yes, reviewed" to "نعم، تمت المراجعة",
"Provider search" to "البحث عن مقدمي الخدمات",
"Repair and carpentry only. Search by city without mandatory GPS; distance only when known." to "الإصلاح والنجارة فقط. البحث حسب المدينة دون إلزام بتحديد الموقع؛ تعرض المسافة عند توفرها.",
"Category" to "الفئة",
"Repair" to "إصلاح",
"Carpentry" to "نجارة",
"Specialty" to "التخصص",
"Preferred date" to "التاريخ المفضل",
"Provider" to "مقدم الخدمة",
"Maintenance center" to "مركز الصيانة",
"Triage, assign, review quotes, track work and control closure." to "فرز البلاغات وتعيينها ومراجعة عروض الأسعار ومتابعة العمل وإغلاقه.",
"Report" to "البلاغ",
"Property" to "العقار",
"Priority" to "الأولوية",
"Quote (XAF)" to "عرض السعر (XAF)",
"Quote reference" to "مرجع عرض السعر",
"Triage" to "فرز",
"Low" to "منخفضة",
"Normal" to "عادية",
"Urgent" to "عاجلة",
"Critical" to "حرجة",
"Request clarification" to "طلب توضيح",
"Assign internally" to "تعيين داخلي",
"Staff reference" to "مرجع الموظف",
"Start internal work" to "بدء العمل الداخلي",
"Complete internal work" to "إتمام العمل الداخلي",
"Approve quote" to "اعتماد عرض السعر",
"Request revision" to "طلب مراجعة",
"Request rework" to "طلب إعادة العمل",
"Approve and close" to "اعتماد وإغلاق",
"Provider work orders" to "مهام مقدمي الخدمات",
"Invite or deliberately publish a qualified request. No automatic sending." to "ادعُ مقدم الخدمة أو انشر طلبًا مؤهلًا بإرادتك. لا يوجد إرسال تلقائي.",
"Work order" to "مهمة",
"Server acknowledgement" to "تأكيد استلام الخادم",
"Prepare work order" to "إعداد المهمة",
"Report reference" to "مرجع البلاغ",
"Anonymized technical description" to "وصف فني مجهول الهوية",
"Invite provider" to "دعوة مقدم الخدمة",
"Provider reference" to "مرجع مقدم الخدمة",
"Publish to providers" to "نشر لمقدمي الخدمات",
"Withdraw work order" to "سحب المهمة",
"Work order messages" to "رسائل المهمة",
"Private communication per authorized order. Delivery and read status come from the server." to "مراسلة خاصة لكل مهمة مصرح بها. يحدد الخادم حالة التسليم والقراءة.",
"Conversation" to "المحادثة",
"Last message" to "آخر رسالة",
"Unread" to "غير مقروء",
"Last message status" to "حالة آخر رسالة",
"Send message" to "إرسال رسالة",
"Message" to "الرسالة",
"Mark as read" to "تحديد كمقروء",
"NAXA SECURITY cameras" to "كاميرات المراقبة NAXA",
"View authorized links and their actual status. No feed or access is simulated." to "عرض الروابط المصرح بها وحالتها الفعلية. لا تتم محاكاة البث أو الوصول.",
"Camera" to "الكاميرا",
"Site" to "الموقع",
"Last seen" to "آخر اتصال",
"Link camera" to "ربط الكاميرا",
"Site reference" to "مرجع الموقع",
"NAXA SECURITY camera reference" to "مرجع كاميرا NAXA",
"Revoke link" to "إلغاء الربط",
"Grant manager access" to "منح المسؤول صلاحية",
"Manager reference" to "مرجع المسؤول",
"Revoke video access" to "إلغاء صلاحية الفيديو",
"External listing settlements" to "تسويات الإعلانات الخارجية",
"Internal NAXA declaration. No bank settlement or automatic quota billing." to "تصريح داخلي لدى NAXA. لا توجد تسوية مصرفية أو فوترة تلقائية للحصص.",
"Settlement reference" to "مرجع التسوية",
"External landlord" to "المؤجر الخارجي",
"External reference" to "المرجع الخارجي",
"Declared amount (XAF)" to "المبلغ المصرح به (XAF)",
"Manually reviewed quota" to "الحصة المراجعة يدويًا",
"Declared date" to "تاريخ التصريح",
"Channel" to "القناة",
"Declare external payment" to "التصريح بدفع خارجي",
"External payment reference" to "مرجع الدفع الخارجي",
"Manually approved publication count" to "عدد الإعلانات المعتمدة يدويًا",
"Cash" to "نقدًا",
"MTN MoMo" to "MTN MoMo",
"Orange Money" to "Orange Money",
"Bank" to "بنك",
"Other" to "أخرى",
"Property services" to "الخدمات العقارية",
"Choose" to "اختر",
"Search / refresh" to "بحث / تحديث",
"Service unavailable or access denied. No operation is confirmed." to "الخدمة غير متاحة أو الوصول مرفوض. لم يتم تأكيد أي عملية.",
"No results" to "لا توجد نتائج",
"Select" to "تحديد",
"I confirm this action" to "أؤكد هذه العملية",
"Action confirmed by server" to "تم تأكيد العملية من الخادم",
"Cancel" to "إلغاء",
"Location unavailable; search by city." to "الموقع غير متاح؛ ابحث حسب المدينة.",
"Location not shared; search by city." to "لم تتم مشاركة الموقع؛ ابحث حسب المدينة.",
"Use my approximate location" to "استخدم موقعي التقريبي",
"Message history" to "سجل الرسائل",
"Landlord" to "المؤجر")
private fun b5Label(locale:String,en:String,fr:String)=if(locale=="ar")b5Arabic[en]?:en else if(locale=="en")en else fr
private fun b5ActionAllowed(role:String,op:String):Boolean {
 if(op in setOf("n5_assisted_listing_activate","n5_assisted_listing_declare_payment"))return role=="support"
 if(op in setOf("n5_camera_grant","n5_camera_revoke_grant","n5_mission_invite","n5_mission_publish","n5_mission_withdraw","n5_camera_link","n5_camera_unlink","n5_maintenance_quote_approve","n5_maintenance_quote_revise","n5_maintenance_close","n5_maintenance_rework"))return role=="owner"
 if(role=="concierge")return op in setOf("n5_maintenance_start","n5_maintenance_complete","n5_maintenance_clarify")
 return true
}
internal fun b5PageAllowed(role:String,operation:String)=b5Pages.any{role in it.roles&&(operation==it.op||it.actions.any{a->a.op==operation&&b5ActionAllowed(role,a.op)})}
/** Session-only B5 view memory, separated by root and page. Never retain consent. */
internal class B5PageMemory {
 val filters=mutableStateOf(emptyMap<String,String>())
 val values=mutableStateOf(emptyMap<String,String>())
 val rows=mutableStateOf(emptyList<JSONObject>())
 val loaded=mutableStateOf(false)
 val selected=mutableStateOf("")
 val actionOp=mutableStateOf<String?>(null)
 val pendingKey=mutableStateOf("")
 val pendingId=mutableStateOf("")
 val offset=mutableStateOf(0)
 val next=mutableStateOf<Int?>(null)
 val direct=mutableStateOf("")
 val applied=mutableStateOf("")
}
internal class B5RootMemory {
 val selected=mutableStateOf("")
 private val pages=mutableMapOf<String,B5PageMemory>()
 fun page(id:String):B5PageMemory=pages.getOrPut(id){B5PageMemory()}
}
@Composable internal fun B5Pages(api:LoyableAuth,s:NativeSession,locale:String,pageIds:Set<String>?=null,memory:B5RootMemory=remember(s.org,s.member,s.device,s.role,pageIds){B5RootMemory()}){
 val pages=b5Pages.filter{s.role in it.roles&&(pageIds==null||it.id in pageIds)}.map{p->p.copy(actions=p.actions.filter{b5ActionAllowed(s.role,it.op)})}
 var selected by memory.selected
 if(pages.isEmpty())return
 if(pageIds==null)LivingSectionTitle(b5Label(locale,"Property services","Services immobiliers"))
 BoxWithConstraints(Modifier.fillMaxWidth().testTag("living-service-destinations")){
  val columns=if(maxWidth>=280.dp&&androidx.compose.ui.platform.LocalDensity.current.fontScale<=1.3f)2 else 1
  Column(verticalArrangement=Arrangement.spacedBy(4.dp)){
   pages.chunked(columns).forEach{group->
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
     group.forEach{p->
      val chosen=selected==p.id
      FilterChip(selected=chosen,onClick={selected=p.id},
       label={Text(b5Label(locale,p.en,p.fr),style=MaterialTheme.typography.labelLarge)},
       modifier=Modifier.weight(1f).heightIn(min=LivingSpace.touch).testTag("living-service-"+p.id))
     }
     repeat(columns-group.size){Spacer(Modifier.weight(1f))}
    }
   }
  }
 }
 pages.find{it.id==selected}?.let{p->key(p.id){
  val pageMemory=remember(memory,p.id){memory.page(p.id)}
  // The marketplace uses exactly the same public presentation and detail contract in every authenticated workspace.
  // Keep the other B5 business screens and their independent state unchanged.
  if(p.id=="market")B5PageBody(api,s,p,locale,pageMemory,featured=true)
  else LivingDetailReveal{B5PageBody(api,s,p,locale,pageMemory);if(p.id=="listings"&&s.role=="owner")MarketOwnerPanel(api,s,locale)}
 }}
}
@Composable private fun B5Entry(f:B5Field,value:String,locale:String,change:(String)->Unit){
 if(f.kind=="select"){Text(b5Label(locale,f.en,f.fr));f.options.forEach{o->LivingChoice(b5Label(locale,o.en,o.fr)+(if(value==o.value)" ✓" else ""),value==o.value,true,{change(o.value)},Modifier.fillMaxWidth().testTag("b5-choice-"+f.key+"-"+o.value))}}
 else OutlinedTextField(value=value,onValueChange={change(it.take(if(f.kind=="long")2000 else 160))},label={Text(b5Label(locale,f.en,f.fr))},singleLine=f.kind!="long",modifier=Modifier.fillMaxWidth().testTag("b5-field-"+f.key))
}
private fun b5Payload(fields:List<B5Field>,values:Map<String,String>):JSONObject{
 val j=JSONObject();fields.forEach{f->val v=values[f.key]?.trim().orEmpty();if(v.isNotEmpty())j.put(f.key,if(f.key=="manual_tariff_review")v=="true" else if(f.kind=="number")v.toLong() else v)};return j
}
@Composable private fun B5PageBody(api:LoyableAuth,s:NativeSession?,page:B5Page,locale:String,memory:B5PageMemory=remember{B5PageMemory()},featured:Boolean=false,externalLauncher:((android.content.Intent)->Unit)?=null){
 val en=locale=="en"
 val scope=rememberCoroutineScope();var filters by memory.filters;var values by memory.values;var rows by memory.rows;var loaded by memory.loaded;var selected by memory.selected;var actionOp by memory.actionOp;var confirmed by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var pendingKey by memory.pendingKey;var pendingId by memory.pendingId;var offset by memory.offset;var next by memory.next;var direct by memory.direct;var applied by memory.applied;var detail by remember{mutableStateOf<JSONObject?>(null)};var detailOrigin by remember{mutableStateOf<Rect?>(null)};var detailPhoto by remember{mutableStateOf<android.graphics.Bitmap?>(null)}
 suspend fun call(op:String,input:JSONObject)=withContext(Dispatchers.IO){if(page.id=="market")api.b5PublicMarketplace(input) else api.b5Page(requireNotNull(s),op,input)}
 suspend fun load(pageOffset:Int=0,query:String?=null){val input=if(page.id=="market"){if(query!=null)JSONObject(query) else b5Payload(page.filters,filters).put("limit",20).also{if(direct.isNotBlank())it.put("listing_id",direct.trim())}}else b5Payload(page.filters,filters);applied=input.toString();if(page.id=="market")input.put("offset",pageOffset);val data=call(page.op,input);offset=pageOffset;next=data.optInt("next_offset",-1).takeIf{it>pageOffset};val result=data.getJSONArray("rows");rows=(0 until result.length()).map{result.getJSONObject(it)}.filter{it.optString("id").isNotBlank()};loaded=true;selected="";detail=null;actionOp=null;values=emptyMap();confirmed=false}
 fun run(preserveResults:Boolean=false,block:suspend ()->Unit){if(busy)return;busy=true;message="";scope.launch(Dispatchers.Main.immediate){try{block()}catch(e:CancellationException){throw e}catch(e:Exception){if(!preserveResults){loaded=false;rows=emptyList();selected="";actionOp=null};message=b5Label(locale,"Service unavailable or access denied. No operation is confirmed.","Service indisponible ou accès refusé. Aucune opération n’est confirmée.")}finally{busy=false}}}
 var filterOpen by remember{mutableStateOf(false)}
 val marketFiltersPresent=page.id=="market"&&(filters.values.any{it.isNotBlank()}||direct.isNotBlank())
 fun resetMarketplace(){
  run{
   filters=emptyMap();direct=""
   load()
   filterOpen=false
  }
 }
 LaunchedEffect(featured,s?.access){if(featured&&!loaded)run{load()}}
 if(featured){
  val phrase=page.filters.first{it.key=="query"}
  Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(6.dp),verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
   OutlinedTextField(filters[phrase.key].orEmpty(),{filters=filters+(phrase.key to it.take(160))},
    singleLine=true,label={Text(b5Label(locale,"Search properties","Rechercher un bien"))},
    modifier=Modifier.weight(1f).testTag("living-explore-search"))
   Button(enabled=!busy,onClick={run{load()}},modifier=Modifier.heightIn(min=48.dp).testTag("living-explore-submit")){
    Text(b5Label(locale,"Search","Chercher"))
   }
  }
  Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){
   TextButton(onClick={filterOpen=!filterOpen},enabled=!busy,modifier=Modifier.heightIn(min=48.dp).testTag("living-explore-filters")){
    Text(if(filterOpen)b5Label(locale,"Hide filters","Masquer les filtres") else b5Label(locale,"Filters","Filtres"))
   }
   if(marketFiltersPresent)TextButton(onClick={resetMarketplace()},enabled=!busy,
    modifier=Modifier.heightIn(min=48.dp).testTag("living-explore-reset")){
    Text(b5Label(locale,"Reset","Réinitialiser"))
   }
  }
 }
 if(!featured)LivingSectionTitle(b5Label(locale,page.en,page.fr),compact=true)
 if(!featured||filterOpen){
 if(page.id in setOf("market","geo")){ApproximateLocationButton(en){lat,lon->filters=filters+mapOf("latitude" to lat,"longitude" to lon)};if(filters.containsKey("latitude")||filters.containsKey("longitude"))TextButton(onClick={filters=filters- setOf("latitude","longitude","radius_km")}){Text(if(locale=="ar")"إزالة موقعي" else if(en)"Remove my location" else "Retirer ma position")}}
 page.filters.filter{!featured||it.key!="query"}.forEach{f->B5Entry(f,filters[f.key].orEmpty(),locale){filters=filters+(f.key to it)}}
 if(page.id=="market")OutlinedTextField(value=direct,onValueChange={direct=it.take(36)},label={Text(if(locale=="ar")"مرجع الإعلان" else if(en)"Listing reference" else "Référence de l’annonce")})
 Button(enabled=!busy,onClick={run{load();if(featured)filterOpen=false}},modifier=Modifier.fillMaxWidth().heightIn(min=LivingSpace.touch)){Text(if(featured)b5Label(locale,"Apply filters","Appliquer les filtres") else b5Label(locale,"Search / refresh","Rechercher / actualiser"))}
 }
 if(page.id=="market"&&loaded)Row{TextButton(enabled=!busy&&offset>0,onClick={run{load((offset-20).coerceAtLeast(0),applied)}}){Text(if(locale=="ar")"السابق" else if(en)"Previous" else "Précédent")};Text((offset/20+1).toString());TextButton(enabled=!busy&&next!=null,onClick={run{load(requireNotNull(next),applied)}}){Text(if(locale=="ar")"التالي" else if(en)"Next" else "Suivant")}}
 if(busy&&!loaded)LivingListSkeleton()
 if(loaded&&rows.isEmpty())LivingStatePanel(LivingPanelState.EMPTY,b5Label(locale,"No results","Aucun résultat"),
  if(featured&&marketFiltersPresent)b5Label(locale,"Try a broader search, or reset the filters.","Élargis la recherche ou réinitialise les filtres.") else "")
 if(featured&&loaded&&rows.isNotEmpty()){
  val caption=if(rows.size==1)b5Label(locale,"1 property on this page","1 bien sur cette page")
   else b5Label(locale,"${rows.size} properties on this page","${rows.size} biens sur cette page")
  Text(caption,modifier=Modifier.testTag("living-market-page-count"),style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.onSurfaceVariant)
 }
 val coverIds=if(page.id=="market")rows.map{it.getString("id")} else emptyList()
 var covers by remember(rows,s?.member){mutableStateOf(emptyMap<String,android.graphics.Bitmap>())}
 var finishedCovers by remember(rows,s?.member){mutableStateOf(emptySet<String>())}
 LaunchedEffect(rows,s?.member){
  coverIds.forEach{id->readMarketCover(api,id)?.let{covers=covers+(id to it)};finishedCovers=finishedCovers+id}
 }
 if(page.id=="market")rows.forEach{r->
  val id=r.getString("id")
  val cover=covers[id]
  val photoCoordinates=remember(id){arrayOfNulls<LayoutCoordinates>(1)}
  val listingView=LocalView.current
  val open={run(preserveResults=true){
   val record=withContext(Dispatchers.IO){api.marketPublicDetail(id,UUID.randomUUID().toString())}
   require(record.getString("id")==id)
   detailPhoto=covers[id]
   detailOrigin=photoCoordinates[0]?.marketPhotoOnScreen(listingView)
   detail=record
  }}
  if(featured){
   OutlinedCard(onClick=open,enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("living-market-card-"+id)){
    if(cover!=null)Image(cover.asImageBitmap(),contentDescription=b5Label(locale,"Property photo","Photo du logement"),
     modifier=Modifier.fillMaxWidth().aspectRatio(1.9f).onGloballyPositioned{photoCoordinates[0]=it}.testTag("living-market-preview-"+id),contentScale=ContentScale.Crop)
    else if(id !in finishedCovers)LivingSkeletonBlock(Modifier.fillMaxWidth().aspectRatio(1.9f))
    else Text(b5Label(locale,"Photo unavailable","Photo indisponible"),modifier=Modifier.padding(12.dp),style=MaterialTheme.typography.bodySmall)
    Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(2.dp)){
     Text(r.optString("title"),style=MaterialTheme.typography.titleMedium)
     val location=listOf(r.optString("neighborhood"),r.optString("city")).filter{it.isNotBlank()}.distinct().joinToString(" · ")
     if(location.isNotBlank())Text(location,style=MaterialTheme.typography.bodyMedium)
     r.optLong("rent",-1).takeIf{it>=0}?.let{Text(loyableHomeMoney(it,locale),style=MaterialTheme.typography.titleSmall,color=MaterialTheme.colorScheme.primary)}
     r.optLong("caution",-1).takeIf{it>=0}?.let{Text(b5Label(locale,"Deposit","Caution")+" : "+loyableHomeMoney(it,locale),style=MaterialTheme.typography.bodySmall)}
    }
   }
  }else LivingRecord(Modifier.testTag("living-market-card-"+id)){
   if(cover!=null)Image(cover.asImageBitmap(),contentDescription=b5Label(locale,"Property photo","Photo du logement"),
    modifier=Modifier.fillMaxWidth().aspectRatio(2.3f).onGloballyPositioned{photoCoordinates[0]=it}.testTag("living-market-preview-"+id),contentScale=ContentScale.Crop)
   page.columns.forEach{(k,fr,eg)->if(r.has(k)&&!r.isNull(k)&&(r.opt(k) is String||r.opt(k) is Number))Text(b5Label(locale,eg,fr)+": "+r.optString(k),
    style=if(k in setOf("title","rent"))MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodyMedium)}
   TextButton(enabled=!busy,onClick=open,modifier=Modifier.heightIn(min=48.dp).testTag("living-market-open-"+id)){Text(if(locale=="ar")"عرض الإعلان" else if(en)"View listing" else "Voir l’annonce")}
   Text((if(locale=="ar")"مرجع الإعلان" else if(en)"Listing reference" else "Référence de l’annonce")+": "+id,style=MaterialTheme.typography.bodySmall)
  }
 }
 else rows.forEach{r->LivingRecord{page.columns.forEach{(k,fr,eg)->if(r.has(k)&&!r.isNull(k)&&(r.opt(k) is String||r.opt(k) is Number))Text((b5Label(locale,eg,fr))+": "+r.optString(k),style=if(k in setOf("title","name","rent","amount"))MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurface)};if(s!=null&&page.id in setOf("listings","assisted")&&selected==r.getString("id")&&s.role in setOf("owner","publisher"))key(selected){LoyableAttachments(api,s,locale,"listing_photo",selected)};if(page.id=="messages"){val history=r.optJSONArray("messages");if(history!=null){Text(b5Label(locale,"Message history","Historique des messages"));for(i in 0 until history.length()){val msg=history.getJSONObject(i);Text((if(msg.optString("author_role")=="provider"){b5Label(locale,"Provider","Prestataire")}else{b5Label(locale,"Landlord","Bailleur")})+": "+msg.optString("body"));Text(msg.optString("created_at")+" — "+msg.optString("state"))}}};page.actions.firstOrNull{it.op=="n5_maintenance_triage"&&r.optString("state") in setOf("received","awaiting_landlord_reactivation","clarification_requested")}?.let{triage->val recordId=r.getString("id");OutlinedButton(enabled=!busy,onClick={selected=recordId;values=emptyMap();confirmed=false;actionOp=triage.op},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("b5-open-action-"+triage.op+"-"+recordId)){Text(b5Label(locale,triage.en,triage.fr))}};if(page.op=="n5_maintenance_inbox"&&s!=null)key(r.getString("id")){MaintenanceFollowup(api,s,locale,r.getString("id"))};if(page.actions.any{it.selected})TextButton(enabled=!busy,onClick={selected=r.getString("id");actionOp=null;confirmed=false},modifier=Modifier.testTag("b5-select-record-"+r.getString("id"))){Text((b5Label(locale,"Select","Sélectionner"))+(if(selected==r.getString("id"))" ✓" else ""))}}}
 if(page.id=="market")detail?.let{d->key(d.getString("id")){
  MarketPhotoDialog(api,d,locale,detailPhoto,detailOrigin,externalLauncher){detail=null;detailPhoto=null;detailOrigin=null}
 }}
 if(loaded){page.actions.filter{it.op!="n5_maintenance_triage"&&(!it.selected||selected.isNotBlank())}.forEach{a->TextButton(enabled=!busy,onClick={actionOp=a.op;values=emptyMap();confirmed=false},modifier=Modifier.testTag("b5-open-action-"+a.op)){Text(b5Label(locale,a.en,a.fr))}}
 page.actions.firstOrNull{it.op==actionOp&&(!it.selected||rows.any{row->row.optString("id")==selected})}?.let{a->
  val title=b5Label(locale,a.en,a.fr)
  val enabled=!busy&&confirmed&&a.fields.all{f->val v=values[f.key].orEmpty();v.isNotBlank()&&(f.kind!="number"||(v.toLongOrNull()?:0)>0)}
  val submit:()->Unit={run{
   val input=b5Payload(a.fields,values);if(a.selected)input.put("record_id",selected)
   val k=a.op+input.toString();if(pendingKey!=k||pendingId.isEmpty()){pendingKey=k;pendingId=UUID.randomUUID().toString()}
   val result=call(a.op,input.put("event_id",pendingId).put("confirmed",true));pendingId="";pendingKey=""
   message=b5Label(locale,"Action confirmed by server","Action confirmée par le serveur")+": "+result.optString("state")
   try{load()}catch(e:CancellationException){throw e}catch(_:Exception){loaded=false;rows=emptyList();selected="";actionOp=null}
  }}
  val fields:@Composable ()->Unit={a.fields.forEach{f->B5Entry(f,values[f.key].orEmpty(),locale){values=values+(f.key to it);confirmed=false}}}
  val consent:@Composable ()->Unit={
   Row(verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
    Checkbox(checked=confirmed,onCheckedChange={confirmed=it},modifier=Modifier.testTag("b5-confirm-action-"+a.op))
    Text(b5Label(locale,"I confirm this action","Je confirme cette action"))
   }
  }
  val commit:@Composable (Modifier)->Unit={m->Button(modifier=m.testTag("b5-submit-action-"+a.op),enabled=enabled,onClick=submit){Text(title)}}
  if(a.op=="n5_maintenance_triage"){
   val dismiss:()->Unit={if(!busy){actionOp=null;confirmed=false}}
   Dialog(onDismissRequest=dismiss,properties=DialogProperties(securePolicy=SecureFlagPolicy.SecureOn,dismissOnClickOutside=false)){
    Surface(Modifier.fillMaxWidth().fillMaxHeight(.86f).testTag("b5-action-dialog-"+a.op),shape=MaterialTheme.shapes.large){
     Column(Modifier.fillMaxSize().padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
      Text(title,style=MaterialTheme.typography.titleLarge)
      Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(6.dp)){fields()}
      consent()
      Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
       TextButton(onClick=dismiss,enabled=!busy,modifier=Modifier.heightIn(min=48.dp)){Text(b5Label(locale,"Cancel","Annuler"))}
       commit(Modifier.weight(1f).heightIn(min=48.dp))
      }
     }
    }
   }
  }else{
   Text(title);fields();consent();commit(Modifier)
   TextButton(onClick={actionOp=null}){Text(b5Label(locale,"Cancel","Annuler"))}
  }
 }}
 if(message.isNotEmpty())Text(message)
}

private fun LayoutCoordinates.marketPhotoOnScreen(view:android.view.View):Rect?{
 if(!isAttached||!view.isAttachedToWindow||size.width<=0||size.height<=0)return null
 val onScreen=IntArray(2).also(view::getLocationOnScreen)
 val inWindow=IntArray(2).also(view::getLocationInWindow)
 val p=positionInWindow()+Offset((onScreen[0]-inWindow[0]).toFloat(),(onScreen[1]-inWindow[1]).toFloat())
 if(!p.x.isFinite()||!p.y.isFinite())return null
 return Rect(p.x,p.y,p.x+size.width,p.y+size.height)
}

private fun marketPhotoMix(a:Float,b:Float,f:Float)=a+(b-a)*f

// The detail stays in a secure full-screen dialog. A copy of the very same
// listing photo bridges the two windows; the list stays mounted underneath.
@Composable private fun MarketPhotoDialog(
 api:LoyableAuth,record:JSONObject,locale:String,preview:android.graphics.Bitmap?,
 origin:Rect?,externalLauncher:((android.content.Intent)->Unit)?,onClose:()->Unit
){
 Dialog(onDismissRequest=onClose,properties=DialogProperties(
  usePlatformDefaultWidth=false,decorFitsSystemWindows=false,
  dismissOnBackPress=false,dismissOnClickOutside=false,securePolicy=SecureFlagPolicy.SecureOn)){
  val enabled=livingMotionEnabled()
  val dialogView=LocalView.current
  val dialogWindow=(dialogView.parent as? DialogWindowProvider)?.window
  SideEffect{
   dialogWindow?.setWindowAnimations(0)
   dialogWindow?.setBackgroundDrawableResource(android.R.color.transparent)
   dialogWindow?.clearFlags(android.view.WindowManager.LayoutParams.FLAG_DIM_BEHIND)
  }
  val progress=remember{Animatable(if(enabled)0f else 1f)}
  val scope=rememberCoroutineScope()
  val density=LocalDensity.current
  val screenHeight=LocalConfiguration.current.screenHeightDp
  val photoHeight=with(density){livingHeroHeightDp(screenHeight).dp.toPx()}
  var host by remember{mutableStateOf<Rect?>(null)}
  var moved by remember{mutableStateOf(false)}
  var closing by remember{mutableStateOf(false)}
  var returning by remember{mutableStateOf(false)}
  val watchScroll=remember{
   object:NestedScrollConnection{
    override fun onPostScroll(consumed:Offset,available:Offset,source:NestedScrollSource):Offset{
     if(kotlin.math.abs(consumed.y)>.5f)moved=true
     return Offset.Zero
    }
   }
  }
  var gesturePosition by remember{mutableStateOf<Float?>(null)}
  val close:()->Unit={
   if(!closing){
    closing=true
    returning=true
    val at=gesturePosition
    if(!enabled)onClose()
    else scope.launch{
     if(at!=null)progress.snapTo(at)
     gesturePosition=null
     progress.animateTo(0f,tween(230,easing=FastOutSlowInEasing))
     onClose()
    }
   }
  }
  fun returnProgress(value:Float){
   if(!closing){
    returning=true
    if(enabled)gesturePosition=1f-value.coerceIn(0f,1f)
   }
  }
  fun cancelReturn(){
   if(closing)return
   val at=gesturePosition
   scope.launch{
    if(at!=null)progress.snapTo(at)
    gesturePosition=null
    if(enabled)progress.animateTo(1f,tween(180,easing=FastOutSlowInEasing))
    returning=false
   }
  }
  LaunchedEffect(host!=null,enabled){
   if(host!=null&&!closing&&!returning)progress.animateTo(1f,tween(if(enabled)320 else 0,easing=FastOutSlowInEasing))
  }
  // ComponentDialog already bridges its AndroidX dispatcher to the window.
  // Use that same owner instead of registering a competing platform callback.
  val dialogOwner=dialogWindow?.decorView?.findViewTreeOnBackPressedDispatcherOwner()
  val handleBack:@Composable ()->Unit={
   PredictiveBackHandler(enabled=!closing){events->
    try{events.collect{event->returnProgress(event.progress)};close()}
    catch(e:CancellationException){cancelReturn();throw e}
   }
  }
  if(dialogOwner!=null){
   CompositionLocalProvider(LocalOnBackPressedDispatcherOwner provides dialogOwner,content=handleBack)
  }else handleBack()
  Box(Modifier.fillMaxSize()
   .testTag(if((gesturePosition?:1f)<.995f)"living-market-back-in-flight" else "living-market-photo-scene")
   .onGloballyPositioned{host=it.marketPhotoOnScreen(dialogView)}){
   val frame=host
   val f=(gesturePosition?:progress.value).coerceIn(0f,1f)
   val crosses=enabled&&preview!=null&&origin!=null&&frame!=null&&
    origin.top>=frame.top&&origin.bottom<=frame.bottom&&origin.left>=frame.left-1f&&origin.right<=frame.right+1f&&(!returning||!moved)
   val sceneAlpha=if(!enabled)1f else if(crosses)((f-.34f)/.66f).coerceIn(0f,1f) else f
   Surface(Modifier.fillMaxSize().nestedScroll(watchScroll).graphicsLayer{alpha=sceneAlpha},color=MaterialTheme.colorScheme.background){
    MarketNativeDetail(api,record,locale,preview,externalLauncher,close)
   }
   if(crosses&&f<1f&&preview!=null&&origin!=null&&frame!=null){
    val left=marketPhotoMix(origin.left-frame.left,0f,f)
    val top=marketPhotoMix(origin.top-frame.top,0f,f)
    val width=marketPhotoMix(origin.width,frame.width,f)
    val height=marketPhotoMix(origin.height,photoHeight,f)
    Image(preview.asImageBitmap(),contentDescription=null,contentScale=ContentScale.Crop,
     modifier=Modifier.absoluteOffset{IntOffset(left.roundToInt(),top.roundToInt())}
      .size(with(density){width.toDp()},with(density){height.toDp()})
      .graphicsLayer{alpha=(1f-((f-.78f)/.22f)).coerceIn(0f,1f)}
      .testTag("living-market-photo-transition"))
   }
  }
 }
}

@Composable internal fun B5PublicMarketplace(api:LoyableAuth,locale:String,externalLauncher:((android.content.Intent)->Unit)?=null){
 val memory=remember{B5PageMemory()}
 B5PageBody(api,null,b5Pages.first{it.id=="market"},locale,memory,featured=true,externalLauncher=externalLauncher)
}

@Composable internal fun LivingExploreMarketplace(api:LoyableAuth,s:NativeSession,locale:String,memory:B5PageMemory){
 if(s.role !in setOf("owner","tenant"))return
 B5PageBody(api,s,b5Pages.first{it.id=="market"},locale,memory,featured=true)
}
