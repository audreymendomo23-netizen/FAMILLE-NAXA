package cm.naxa.loyable

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*
import org.json.JSONObject
import java.util.UUID

// Server-generated unsigned drafts. No local entitlement calculation.
@Composable internal fun PropertyDraftPanel(api:LoyableAuth,s:NativeSession,locale:String){
 if(s.role!="owner")return
 val ctx=LocalContext.current;val scope=rememberCoroutineScope()
 fun tr(fr:String,en:String,ff:String,ar:String)=when(locale){"en"->en;"ff-CM"->ff;"ar"->ar;else->fr}
 var allowance by remember{mutableStateOf<JSONObject?>(null)}
 var leases by remember{mutableStateOf(emptyList<JSONObject>())}
 var lease by remember{mutableStateOf("")}
 var chooseLease by remember{mutableStateOf(false)}
 var kind by remember{mutableStateOf("contract")}
 var direction by remember{mutableStateOf("entry")}
 var owner by remember{mutableStateOf("")};var notes by remember{mutableStateOf("")};var date by remember{mutableStateOf("")}
 var busy by remember{mutableStateOf(false)};var status by remember{mutableStateOf("")}
 var retry by remember{mutableStateOf<Pair<String,String>?>(null)}
 var pendingContent by remember{mutableStateOf<String?>(null)}
 val save=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/plain")){uri->
  val body=pendingContent;pendingContent=null
  if(uri==null||body==null){status=tr("Export annulé — réessayez sans nouveau débit.","Export cancelled — retry without another debit.","Aawtagol dartinaama.","تم إلغاء التصدير، أعد المحاولة دون خصم جديد");busy=false}
  else scope.launch{try{withContext(Dispatchers.IO){ctx.contentResolver.openOutputStream(uri,"wt")?.use{it.write(body.toByteArray(Charsets.UTF_8))}?:error("write unavailable")};status=tr("Brouillon enregistré.","Draft saved.","Binndannde danndaama.","تم حفظ المسودة")}catch(e:CancellationException){throw e}catch(_:Exception){status=tr("Export non confirmé.","Export not confirmed.","Aawtagol tabbitinaaka.","لم يتم تأكيد التصدير")}finally{busy=false}}
 }
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;status="";scope.launch{try{block()}catch(e:CancellationException){throw e}catch(_:Exception){status=tr("Accès ou génération non confirmé.","Access or generation not confirmed.","Naatirgol tabbitinaaka.","لم يتم تأكيد الوصول أو الإنشاء");busy=false}}}
 LivingSectionTitle(tr("Contrats et états des lieux","Contracts and inspections","Konngol e ƴeewtagol suudu","العقود ومحاضر المعاينة"),Modifier.testTag("property-draft-title"),compact=true)
 Text(tr("Brouillons non signés, à compléter et vérifier.","Unsigned drafts, complete and review.","Binndanɗe siifaaka.","مسودات غير موقعة، تستكمل وتراجع"))
 Button(enabled=!busy,onClick={run{val pair=withContext(Dispatchers.IO){api.property(s,"draft_allowance") to api.property(s,"list")};allowance=pair.first;val arr=pair.second.getJSONArray("leases");leases=(0 until arr.length()).map{arr.getJSONObject(it)};busy=false}}){Text(tr("Vérifier mon accès","Verify access","Ƴeewto naatirgol","تحقق من الوصول"))}
 allowance?.let{q->
  if(!q.optBoolean("unlimited"))Text(tr("Contrats","Contracts","Konngol","العقود")+" : "+q.optInt("contract_remaining")+" · "+tr("États des lieux","Inspections","Ƴeewtagol","المعاينات")+" : "+q.optInt("inspection_remaining"))
  fun leaseLabel(r:JSONObject)=r.optString("starts_on")+" — "+r.optString("ends_on")+" · "+r.optString("monthly_rent")+" FCFA"
  if(leases.isEmpty())LivingRecord{Text(tr("Aucun bail disponible","No lease available","Alaa konngol","لا يوجد عقد متاح"))}
  else{
   val current=leases.firstOrNull{it.optString("id")==lease}
   OutlinedButton(enabled=!busy,onClick={chooseLease=!chooseLease},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("property-draft-lease-picker")){
    Text(current?.let(::leaseLabel)?:tr("Choisir un bail","Choose a lease","Suɓo konngol","اختر عقداً"))
   }
   if(chooseLease)Column(Modifier.testTag("property-draft-leases"),verticalArrangement=Arrangement.spacedBy(6.dp)){
    leases.forEach{r->LivingChoice(leaseLabel(r),lease==r.getString("id"),!busy,{lease=r.getString("id");chooseLease=false},Modifier.fillMaxWidth())}
   }
  }
  if(lease.isNotBlank()&&leases.any{it.optString("id")==lease}){
  Row{TextButton(enabled=!busy,onClick={kind="contract"}){Text((if(kind=="contract")"✓ " else "")+tr("Contrat","Contract","Konngol","عقد"))};TextButton(enabled=!busy,onClick={kind="inspection"}){Text((if(kind=="inspection")"✓ " else "")+tr("État des lieux","Inspection","Ƴeewtagol","معاينة"))}}
  OutlinedTextField(owner,{owner=it.take(160)},enabled=!busy,label={Text(tr("Nom du bailleur","Landlord name","Innde jom suudu","اسم المؤجر"))},modifier=Modifier.fillMaxWidth())
  if(kind=="inspection"){Row{TextButton(enabled=!busy,onClick={direction="entry"}){Text((if(direction=="entry")"✓ " else "")+tr("Entrée","Check-in","Naatirde","دخول"))};TextButton(enabled=!busy,onClick={direction="exit"}){Text((if(direction=="exit")"✓ " else "")+tr("Sortie","Check-out","Yaltirde","خروج"))}};OutlinedTextField(date,{date=it.take(10)},enabled=!busy,label={Text(tr("Date AAAA-MM-JJ","Date YYYY-MM-DD","Ñalngu YYYY-MM-DD","التاريخ YYYY-MM-DD"))})}
  OutlinedTextField(notes,{notes=it.take(4000)},enabled=!busy,label={Text(if(kind=="inspection")tr("Observations","Observations","Humpito","الملاحظات")else tr("Clauses complémentaires","Additional clauses","Konngol goɗɗol","شروط إضافية"))},modifier=Modifier.fillMaxWidth())
  Button(enabled=!busy&&lease.isNotBlank()&&(kind=="contract"||notes.isNotBlank()&&Regex("\\d{4}-\\d{2}-\\d{2}").matches(date)),onClick={run{
   val input=JSONObject().put("lease_id",lease).put("kind",kind).put("owner_name",owner).put("notes",notes).put("confirmed",true)
   if(kind=="inspection")input.put("inspection_date",date).put("direction",direction)
   val key=input.toString();val id=retry?.takeIf{it.first==key}?.second?:UUID.randomUUID().toString();retry=key to id
   val result=withContext(Dispatchers.IO){api.property(s,"draft_generate",input.put("event_id",id))}
   val name=result.getString("filename");require(name in setOf("LOYABLE-contrat-brouillon.txt","LOYABLE-etat-des-lieux-brouillon.txt"));allowance=result;pendingContent=result.getString("content");save.launch(name)
  }}){Text(tr("Générer et enregistrer","Generate and save","Aawto binndannde","إنشاء وحفظ"))}
  }
 }
 if(busy)LinearProgressIndicator(Modifier.fillMaxWidth().testTag("property-draft-progress"))
 if(status.isNotBlank())Text(status,Modifier.testTag("property-draft-status").semantics{liveRegion=LiveRegionMode.Polite})
}
