package cm.naxa.loyable

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.CancellationSignal
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import kotlinx.coroutines.*
import org.json.JSONObject
import java.util.Locale
import java.util.UUID

internal fun marketCanonicalLink(id:String?=null):String? {
 val raw=BuildConfig.LOYABLE_MARKETPLACE_URL.trim()
 val u=runCatching{java.net.URI(raw)}.getOrNull()?:return null
 if(u.scheme!="https"||u.host.isNullOrBlank()||u.userInfo!=null||u.port!=-1||u.path!="/marketplace"||u.rawQuery!=null||u.rawFragment!=null)return null
 if(id==null)return raw
 if(runCatching{UUID.fromString(id).toString()==id.lowercase()}.getOrDefault(false).not())return null
 return raw+"?annonce="+id
}
private fun marketRows(r:JSONObject):List<JSONObject>{val a=r.getJSONArray("rows");return (0 until a.length()).map{a.getJSONObject(it)}}
private fun JSONObject.mv(k:String)=if(isNull(k))"" else optString(k)
private fun mt(locale:String,fr:String,en:String,ar:String)=when(locale){"en"->en;"ar"->ar;else->fr}

@Composable private fun OwnerGps(locale:String,auto:Boolean,onFix:(String,String,Double)->Unit){
 val ctx=LocalContext.current
 fun t(fr:String,en:String,ar:String)=mt(locale,fr,en,ar)
 val callback by rememberUpdatedState(onFix)
 var msg by remember{mutableStateOf("")};var signal by remember{mutableStateOf<CancellationSignal?>(null)}
 fun allowed()=listOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION).any{ContextCompat.checkSelfPermission(ctx,it)==PackageManager.PERMISSION_GRANTED}
 fun acquire(){
  signal?.cancel();signal=null
  if(!allowed())return
  val mgr=ctx.getSystemService(Context.LOCATION_SERVICE) as LocationManager
  fun accept(loc:Location?){if(loc==null||System.currentTimeMillis()-loc.time>120000||!loc.hasAccuracy()||!loc.accuracy.isFinite()||loc.accuracy<0){msg=t("Position indisponible. Saisie manuelle possible.","Location unavailable. Enter manually.","الموقع غير متاح ويمكن الإدخال يدويًا");return};callback(String.format(Locale.US,"%.6f",loc.latitude),String.format(Locale.US,"%.6f",loc.longitude),loc.accuracy.toDouble());msg=t("Position relevée, à confirmer.","Location captured; confirm it.","تم تحديد الموقع ويجب تأكيده")}
  try{
   val fine=ContextCompat.checkSelfPermission(ctx,Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED
   val provider=listOfNotNull(if(fine)LocationManager.GPS_PROVIDER else null,LocationManager.NETWORK_PROVIDER).firstOrNull{mgr.isProviderEnabled(it)}
   if(provider==null){accept(null);return}
   if(Build.VERSION.SDK_INT>=30){val next=CancellationSignal();signal=next;msg=t("Localisation en cours…","Locating…","جار تحديد الموقع");mgr.getCurrentLocation(provider,next,ContextCompat.getMainExecutor(ctx)){if(signal==next){signal=null;accept(it)}}}else accept(mgr.getLastKnownLocation(provider))
  }catch(_:Exception){signal=null;accept(null)}
 }
 val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){if(allowed())acquire()else msg=t("Localisation refusée. Saisie manuelle possible.","Location denied. Enter manually.","تم رفض الموقع")}
 LaunchedEffect(auto){if(auto&&allowed())acquire()}
 LaunchedEffect(signal){val p=signal;if(p!=null){delay(12000);if(signal==p){p.cancel();signal=null;msg=t("Délai dépassé. Réessayez.","Location timed out. Retry.","انتهت المهلة")}}}
 DisposableEffect(Unit){onDispose{signal?.cancel()}}
 TextButton(onClick={if(allowed())acquire()else permission.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION))}){Text(t("Actualiser ma position","Refresh my location","تحديث موقعي"))}
 TextButton(onClick={runCatching{ctx.startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))}}){Text(t("Paramètres de localisation","Location settings","إعدادات الموقع"))}
 if(msg.isNotEmpty())Text(msg)
}

@Composable internal fun MarketOwnerPanel(api:LoyableAuth,s:NativeSession,locale:String){
 if(s.role!="owner")return
 val ctx=LocalContext.current;val scope=rememberCoroutineScope()
 fun t(fr:String,en:String,ar:String)=mt(locale,fr,en,ar)
 var listings by remember{mutableStateOf(emptyList<JSONObject>())};var offers by remember{mutableStateOf(emptyList<JSONObject>())}
 var selected by remember{mutableStateOf<JSONObject?>(null)};var mode by remember{mutableStateOf("")};var fields by remember{mutableStateOf(emptyMap<String,String>())}
 var accuracy by remember{mutableStateOf<Double?>(null)};var manual by remember{mutableStateOf(false)};var confirm by remember{mutableStateOf(false)};var contact by remember{mutableStateOf(false)}
 var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var stats by remember{mutableStateOf<JSONObject?>(null)};var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 suspend fun call(op:String,input:JSONObject=JSONObject())=withContext(Dispatchers.IO){api.marketOwner(s,op,input)}
 suspend fun load(){listings=marketRows(call("n5_listing_list"));offers=marketRows(call("n6_market_proposals"))}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;msg="";scope.launch(Dispatchers.Main.immediate){try{block()}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Opération non confirmée. Actualisez.","Operation not confirmed. Refresh.","لم يتم تأكيد العملية")}finally{busy=false}}}
 fun choose(r:JSONObject,m:String){selected=r;mode=m;stats=null;pending=null;confirm=false;contact=false;manual=false;accuracy=r.mv("gps_accuracy").toDoubleOrNull();fields=if(m=="gps")mapOf("caution" to r.mv("caution"),"advance_months" to r.mv("advance_months"),"gps_lat" to r.mv("gps_lat"),"gps_lon" to r.mv("gps_lon"),"gps_mode" to r.mv("gps_mode").ifBlank{"approx"},"phone" to r.mv("public_phone"),"whatsapp" to r.mv("public_whatsapp"))else listOf("title","description","city","neighborhood","property_type","rent").associateWith{r.mv(it)}}
 suspend fun mutate(op:String,input:JSONObject){val k=op+input.toString();val eid=pending?.takeIf{it.first==k}?.second?:UUID.randomUUID().toString();pending=k to eid;call(op,input.put("event_id",eid));pending=null;selected=null;mode="";load();msg=t("Enregistré par le serveur.","Saved by server.","تم الحفظ")}
 fun whatsapp(o:JSONObject){
  val n=o.optString("whatsapp");if(!n.matches(Regex("\\+[1-9][0-9]{7,14}")))return
  val body=when(locale){
   "en"->"Hello "+o.optString("full_name")+",\n\nI received your LOYABLE offer for my property in "+o.optString("neighborhood")+", "+o.optString("city")+". Your offer of "+o.optString("rent")+" FCFA per month with "+o.optString("advance_months")+" months in advance interests me. Let us arrange a visit and discuss rental terms. Thank you."
   "ar"->"مرحبًا "+o.optString("full_name")+",\n\nتلقيت عرضك عبر LOYABLE بخصوص المسكن في "+o.optString("neighborhood")+", "+o.optString("city")+". يهمني عرضك بقيمة "+o.optString("rent")+" FCFA شهريًا مع دفعة مقدمة لعدد "+o.optString("advance_months")+" أشهر. لنتفق على زيارة ونناقش شروط الإيجار."
   else->"Bonjour "+o.optString("full_name")+",\n\nJ’ai bien reçu votre proposition concernant mon logement situé à "+o.optString("neighborhood")+", "+o.optString("city")+", via LOYABLE.\n\nVotre proposition de "+o.optString("rent")+" FCFA par mois, avec une avance de "+o.optString("advance_months")+" mois, m’intéresse.\n\nJe vous contacte afin que nous puissions convenir d’une visite du logement et discuter des modalités de location.\n\nAu plaisir de vous lire."
  }
  try{ctx.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://wa.me/"+n.drop(1)+"?text="+Uri.encode(body))))}catch(_:Exception){msg=t("Décision conservée. WhatsApp indisponible.","Decision saved. WhatsApp unavailable.","تم حفظ القرار وواتساب غير متاح")}
 }
 LaunchedEffect(Unit){run{load()}}
 Text(t("Informations de publication et propositions","Listing details and offers","معلومات الإعلانات والعروض"),style=MaterialTheme.typography.titleMedium)
 Button(enabled=!busy,onClick={run{load()}}){Text(t("Actualiser","Refresh","تحديث"))}
 listings.forEach{r->Column(Modifier.fillMaxWidth().padding(6.dp)){
  Text(r.optString("title"))
  val entitlement=when(r.optString("publication_access")){
   "management_active"->if(locale=="ff-CM")"Joɓdi toppitagol hurminaama" else t("Abonnement de gestion actif","Active management subscription","اشتراك إدارة نشط")
   "paid_allocation"->if(locale=="ff-CM")"Yamiroore feññingol tabbitinaama" else t("Droit de publication confirmé","Confirmed publication entitlement","حق نشر مؤكد")
   "payment_required"->if(locale=="ff-CM")"Faddu Marketplace soklaa" else t("Paiement Marketplace requis","Marketplace payment required","يتطلب دفع رسوم السوق")
   "publication_unavailable"->if(locale=="ff-CM")"Yamiroore feññingol heɓotaako" else t("Droit de publication indisponible","Publication entitlement unavailable","حق النشر غير متاح")
   else->""
  }
  if(entitlement.isNotEmpty()){val visibility=when(r.optString("visibility")){"visible"->if(locale=="ff-CM")"Ena yi'ee" else t("Visible","Visible","ظاهر");"hidden"->if(locale=="ff-CM")"Yi'etaake" else t("Non visible","Not visible","غير ظاهر");else->"—"};Text("$entitlement · $visibility",style=MaterialTheme.typography.bodySmall)}
  TextButton(enabled=!busy,onClick={choose(r,"gps")}){Text(t("Localisation et conditions","Location and terms","الموقع والشروط"))}
  TextButton(enabled=!busy,onClick={choose(r,"edit")}){Text(t("Modifier","Edit","تعديل"))}
  TextButton(enabled=!busy,onClick={run{selected=null;mode="";stats=call("n5_listing_stats",JSONObject().put("record_id",r.getString("id")))}}){Text(t("Statistiques","Statistics","إحصاءات"))}
 }}
 stats?.let{r->Text(r.optString("from")+" — "+r.optString("to")+" : "+r.optString("views")+" "+t("vues, pas visiteurs uniques","views, not unique visitors","مشاهدات وليست زوارًا فريدين"))}
 selected?.let{r->key(r.getString("id"),mode){
  Text(r.optString("title"),style=MaterialTheme.typography.titleMedium)
  val gps=mode=="gps"
  val defs=if(gps)listOf(Triple("caution","Caution (FCFA)","Deposit (XAF)"),Triple("advance_months","Mois d’avance","Advance months"),Triple("gps_lat","Latitude","Latitude"),Triple("gps_lon","Longitude","Longitude"),Triple("phone","Téléphone (+237…)","Phone (+237…)"),Triple("whatsapp","WhatsApp (+237…)","WhatsApp (+237…)"))else listOf(Triple("title","Titre","Title"),Triple("description","Description","Description"),Triple("city","Ville","City"),Triple("neighborhood","Quartier","Neighborhood"),Triple("property_type","Type de logement","Property type"),Triple("rent","Loyer (FCFA)","Rent (XAF)"))
  val ar=if(gps)listOf("التأمين","أشهر الدفع المسبق","خط العرض","خط الطول","الهاتف","واتساب")else listOf("العنوان","الوصف","المدينة","الحي","نوع المسكن","الإيجار")
  defs.forEachIndexed{i,(k,fr,en)->OutlinedTextField(value=fields[k].orEmpty(),enabled=!busy,onValueChange={fields=fields+(k to it.take(if(k=="description")2000 else 160));if(k in setOf("gps_lat","gps_lon")){manual=true;accuracy=null};if(k in setOf("phone","whatsapp"))contact=false;confirm=false},label={Text(t(fr,en,ar[i]))},modifier=Modifier.fillMaxWidth())}
  if(gps){
   OwnerGps(locale,r.mv("gps_confirmed_at").isEmpty()&&!manual){lat,lon,a->if(!manual&&!busy){fields=fields+mapOf("gps_lat" to lat,"gps_lon" to lon);accuracy=a;confirm=false}else msg=t("Saisie manuelle conservée.","Manual entry preserved.","تم الحفاظ على الإدخال اليدوي")}
   accuracy?.let{Text(t("Précision","Accuracy","الدقة")+" : "+it.toInt()+" m")}
   Row{listOf("approx","exact").forEach{v->TextButton(enabled=!busy,onClick={fields=fields+("gps_mode" to v);confirm=false}){Text((if(v=="approx")t("Approximative","Approximate","تقريبي")else t("Exacte","Exact","دقيق"))+if(fields["gps_mode"]==v)" ✓" else "")}}}
   Row{Checkbox(checked=contact,enabled=!busy,onCheckedChange={contact=it});Text(t("J’autorise la publication des contacts.","I authorize publication of contacts.","أوافق على نشر بيانات الاتصال"))}
  }
  Row{Checkbox(checked=confirm,enabled=!busy,onCheckedChange={confirm=it});Text(if(gps)t("Je confirme la position du logement et sa visibilité.","I confirm the property location and visibility.","أؤكد موقع المسكن وطريقة عرضه")else t("Je confirme les modifications.","I confirm the changes.","أؤكد التغييرات"))}
  val lat=fields["gps_lat"]?.toDoubleOrNull();val lon=fields["gps_lon"]?.toDoubleOrNull()
  val contacts=listOf("phone","whatsapp").map{fields[it].orEmpty().trim()}
  val valid=if(gps)lat!=null&&lon!=null&&lat in -90.0..90.0&&lon in -180.0..180.0&&(fields["caution"]?.toLongOrNull()?:-1)>=0&&(fields["advance_months"]?.toIntOrNull()?:0)>0&&contacts.all{it.isEmpty()||it.matches(Regex("\\+[1-9][0-9]{7,14}"))}&&(contacts.all{it.isEmpty()}||contact)else (fields["rent"]?.toLongOrNull()?:0)>0&&listOf("title","description","city","property_type").all{!fields[it].isNullOrBlank()}
  Button(enabled=!busy&&confirm&&valid,onClick={run{val input=JSONObject().put("record_id",r.getString("id")).put("expected_revision",r.getInt("revision")).put("confirmed",true);fields.forEach{(k,v)->input.put(k,v.trim())};if(gps)input.put("location_confirmed",true).put("phone_consent",contact).put("whatsapp_consent",contact).put("gps_accuracy",accuracy?:JSONObject.NULL);mutate(if(gps)"n5_listing_configure" else "n5_listing_edit",input)}}){Text(t("Enregistrer","Save","حفظ"))}
  TextButton(enabled=!busy,onClick={selected=null;mode=""}){Text(t("Annuler","Cancel","إلغاء"))}
 }}
 Text(t("Propositions reçues","Offers received","العروض المستلمة"),style=MaterialTheme.typography.titleMedium)
 offers.forEach{o->Column(Modifier.fillMaxWidth().padding(8.dp)){
  Text(o.optString("listing_title")+" · "+o.optString("full_name"));Text(o.optString("age")+" · "+o.optString("profession")+" · "+o.optString("occupants"))
  Text(o.optString("initial_rent")+" → "+o.optString("rent")+" FCFA");Text(o.optString("initial_advance")+" → "+o.optString("advance_months")+" "+t("mois","months","أشهر"));Text(t("Caution","Deposit","التأمين")+" : "+o.optString("caution")+" FCFA");Text(o.optString("whatsapp"));Text(o.optString("expires_at"))
  val state=o.optString("state");Text(when(state){"pending"->t("En attente","Pending","قيد الانتظار");"interested"->t("Intérêt enregistré","Interest saved","تم تسجيل الاهتمام");"declined"->t("Refusée","Declined","مرفوض");"expired"->t("Expirée","Expired","منتهي");else->t("Indisponible","Unavailable","غير متاح")})
  if(state=="pending")Row{listOf("interested","declined").forEach{d->TextButton(enabled=!busy,onClick={run{val res=call("n6_market_decide",JSONObject().put("id",o.getString("id")).put("decision",d).put("confirmed",true));require(res.optString("state")==d);offers=offers.map{if(it.getString("id")==o.getString("id"))JSONObject(it.toString()).put("state",d)else it};if(d=="interested")whatsapp(o)else msg=t("Proposition clôturée.","Offer closed.","تم إغلاق العرض")}}){Text(if(d=="interested")t("Oui","Yes","نعم")else t("Non","No","لا"))}}}
  if(state=="interested")TextButton(onClick={whatsapp(o)}){Text(t("Ouvrir WhatsApp","Open WhatsApp","فتح واتساب"))}
 }}
 if(msg.isNotEmpty())Text(msg)
}
