package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import android.util.Base64
import android.graphics.BitmapFactory
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID

internal class PropertyWorkspaceState {
 val data=mutableStateOf<JSONObject?>(null)
 val busy=mutableStateOf(false)
}
/** Mutable form state held by the authorized root session, not Android saved state. */
internal class PropertyWorkspaceDraft(initialTab:Int){
 val tab=mutableIntStateOf(initialTab)
 val retry=mutableStateOf<Pair<String,String>?>(null)
 val photoRetry=mutableStateOf<Pair<String,String>?>(null)
 val site=mutableStateOf("")
 val label=mutableStateOf("")
 val unit=mutableStateOf("")
 val member=mutableStateOf("")
 val start=mutableStateOf("")
 val end=mutableStateOf("")
 val rent=mutableStateOf("")
 val lease=mutableStateOf("")
 val date=mutableStateOf("")
 val due=mutableStateOf("")
 val amount=mutableStateOf("")
 val channel=mutableStateOf("cash")
 val reference=mutableStateOf("")
 val neighborhood=mutableStateOf("")
 val neighborhoodFilter=mutableStateOf("")
 val buildingSite=mutableStateOf("")
 val buildingName=mutableStateOf("")
 val buildingAddress=mutableStateOf("")
 val profileUnit=mutableStateOf("")
 val profileBuilding=mutableStateOf("")
 val profileAddress=mutableStateOf("")
 val profileType=mutableStateOf("")
 val profileRooms=mutableStateOf("")
 val profileEquipment=mutableStateOf("")
 val buildingOpen=mutableStateOf(false)
 val profileOpen=mutableStateOf(false)
 val renameUnit=mutableStateOf("")
 val renameLabel=mutableStateOf("")
 val tenantEmail=mutableStateOf("")
 val civilite=mutableStateOf("")
 val tenantSearch=mutableStateOf("")
 val tenantId=mutableStateOf("")
 val phone=mutableStateOf("")
 val contactName=mutableStateOf("")
 val contactPhone=mutableStateOf("")
 val through=mutableStateOf("")
 val day=mutableStateOf("5")
 val historicAmount=mutableStateOf("")
 val evidence=mutableStateOf("")
 val photoTarget=mutableStateOf("")
}
@Composable internal fun PropertyWorkspace(api:LoyableAuth,s:NativeSession,locale:String,shared:PropertyWorkspaceState=remember{PropertyWorkspaceState()},tabIds:Set<Int>?=null,showOverview:Boolean=true,showFinance:Boolean=true,autoLoad:Boolean=true,focusRequest:Pair<String,Int>?=null,loadEpoch:Int=0,draft:PropertyWorkspaceDraft=remember(tabIds){PropertyWorkspaceDraft((0..4).first{tabIds==null||it in tabIds})}){
 val t=when(locale){"ar"->listOf("إدارة العقارات","تحديث العقارات","العقارات","عقود الإيجار","الإيجارات","المقبوضات","الموقع","اسم الوحدة","إضافة وحدة","الوحدة","المستأجر","بداية العقد (YYYY-MM-DD)","نهاية العقد (YYYY-MM-DD)","الإيجار الشهري","إنشاء عقد","عقد الإيجار","تاريخ الاستحقاق (YYYY-MM-DD)","إنشاء استحقاق","الاستحقاق","المبلغ المستلم","مرجع الدفع","أؤكد استلام الدفع","تأكيد التحصيل","تم الحفظ","الطلب غير متاح","الرصيد");"en"->listOf("Property management","Refresh property","Properties","Leases","Rent","Receipts","Site","Unit name","Add unit","Unit","Tenant","Lease start (YYYY-MM-DD)","Lease end (YYYY-MM-DD)","Monthly rent","Create lease","Lease","Due date (YYYY-MM-DD)","Create due","Due","Received amount","Payment reference","I confirm receipt of payment","Confirm receipt","Saved","Request unavailable","Balance");"ff-CM"->listOf("Toppitagol suudu","Hesɗitin","Cuɓi","Konngol","Njoɓdi","Jaɓɓugol","Nokku","Innde suudu","Ɓeydu suudu","Suudu","Hodɗo","Fuɗɗorde (YYYY-MM-DD)","Timmirde (YYYY-MM-DD)","Njoɓdi lewru","Sos konngol","Konngol","Ñalngu (YYYY-MM-DD)","Sos ñalngu","Njoɓdi","Ceede keɓaaɗe","Innol","Mi jaɓii ceede","Tabbitin","Danndaama","Heɓotaako","Ko heddii");else->listOf("Gestion immobilière","Actualiser le patrimoine","Patrimoine","Baux","Loyers","Encaissements","Site","Nom du logement","Ajouter le logement","Logement","Locataire","Début du bail (AAAA-MM-JJ)","Fin du bail (AAAA-MM-JJ)","Loyer mensuel","Créer le bail","Bail","Date d’échéance (AAAA-MM-JJ)","Créer l’échéance","Échéance","Montant reçu","Référence d’encaissement","Je confirme avoir reçu le paiement","Confirmer l’encaissement","Enregistré","Demande indisponible","Solde")}
 val scope=rememberCoroutineScope();var data by shared.data;var busy by shared.busy;var message by remember{mutableStateOf("")};val availableTabs=(0..4).filter{tabIds==null||it in tabIds};var tab by draft.tab
 // A navigation request must not be discarded while the shared data is loading.
 // Selecting a tab does not mutate data; form actions remain disabled while busy.
 LaunchedEffect(focusRequest){val target=when(focusRequest?.first){"unit"->0;"receipt"->3;else->null};if(target!=null&&target in availableTabs)tab=target}
 var site by draft.site;var label by draft.label;var unit by draft.unit;var member by draft.member;var start by draft.start;var end by draft.end;var rent by draft.rent;var lease by draft.lease;var date by draft.date;var due by draft.due;var amount by draft.amount;var channel by draft.channel;var reference by draft.reference;var confirm by remember{mutableStateOf(false)}
 val bp=when(locale){"en"->listOf("Buildings","Building site","Building name","Building address","Add building","Unit profile","Unit to detail","Associated building","Unit address","Property type","Room count","Equipment","Save profile");"ff-CM"->listOf("Cuɓoraaɗi","Nokku cuɓorgal","Innde cuɓorgal","Ñiiɓirde cuɓorgal","Ɓeydu cuɓorgal","Fiilde suudu","Suudu","Cuɓorgal jokkondiral","Ñiiɓirde suudu","Fannu suudu","Limre suuduji","Kaɓirɗe","Danndu fiilde");else->listOf("Immeubles","Site de l’immeuble","Nom de l’immeuble","Adresse de l’immeuble","Ajouter l’immeuble","Fiche du logement","Logement à détailler","Immeuble de rattachement","Adresse du logement","Type de bien","Nombre de pièces","Équipements","Enregistrer la fiche")}
 val areaCopy=when(locale){"en"->listOf("Unit neighborhood","Filter by neighborhood","All neighborhoods","Neighborhood not specified");"ff-CM"->listOf("Nokku suudu","Seerndu nokku","Nokkuuje fuu","Nokku heftinaaka");else->listOf("Quartier du logement","Filtrer par quartier","Tous les quartiers","Quartier non renseigné")}
 var neighborhood by draft.neighborhood;var neighborhoodFilter by draft.neighborhoodFilter
 var buildingSite by draft.buildingSite;var buildingName by draft.buildingName;var buildingAddress by draft.buildingAddress;var profileUnit by draft.profileUnit;var profileBuilding by draft.profileBuilding;var profileAddress by draft.profileAddress;var profileType by draft.profileType;var profileRooms by draft.profileRooms;var profileEquipment by draft.profileEquipment;var buildingOpen by draft.buildingOpen;var profileOpen by draft.profileOpen
 var renameUnit by draft.renameUnit;var renameLabel by draft.renameLabel;val renameCopy=when(locale){"en"->listOf("Unit to rename","New unit name","Rename unit");"ff-CM"->listOf("Suudu waylitinde","Innde hesere suudu","Waylu innde suudu");else->listOf("Logement à renommer","Nouveau nom du logement","Renommer le logement")}
 val tenantCopy=when(locale){"en"->listOf("Tenant records","Search tenants","Tenant record","Tenant phone","Emergency contact name","Emergency contact phone number","Save contact details","Lease history","Historical record — contact details hidden","Active record","No tenants found");"ff-CM"->listOf("Fiilde hoɗɓe","Yiylo hodɗo","Fiilde hodɗo","Telefoon hodɗo","Neɗɗo jokkindirteeɗo","Telefoon makko","Danndu humpito","Aslol konngol","Fiilde ɓooynde — humpito suuɗaama","Fiilde jooni","Hodɗo heɓaaka");else->listOf("Fiches locataires","Rechercher un locataire","Dossier locataire","Téléphone du locataire","Personne à contacter en cas d’urgence","Numéro de téléphone d’urgence","Enregistrer les coordonnées","Historique des baux","Dossier historique — coordonnées masquées","Dossier actif","Aucun locataire trouvé")}
 val emailCopy=when(locale){"en"->listOf("Tenant email address","Salutation","Not specified","Mr.","Mrs.","Miss");"ff-CM"->listOf("Iimeel jooɗiiɗo","Innde teddungal","Heftinaaka","Gorko","Debbo","Mademoiselle");else->listOf("Adresse email du locataire","Civilité","Non renseignée","Monsieur","Madame","Mademoiselle")}
 var tenantEmail by draft.tenantEmail;var civilite by draft.civilite
 var tenantSearch by draft.tenantSearch;var tenantId by draft.tenantId;var phone by draft.phone;var contactName by draft.contactName;var contactPhone by draft.contactPhone
 fun validPhone(v:String)=v.isBlank()||v.matches(Regex("[+]?[0-9]{7,15}"))
 var through by draft.through;var day by draft.day;var retry by draft.retry;var historicAmount by draft.historicAmount;var evidence by draft.evidence
 fun run(op:String,input:JSONObject=JSONObject()){
  if(busy)return;busy=true;message="";scope.launch{try{if(op!="list"){val k=op+input.toString();val id=retry?.takeIf{it.first==k}?.second?:UUID.randomUUID().toString();retry=k to id;val payload=JSONObject(input.toString()).put("event_id",id);withContext(Dispatchers.IO){api.property(s,op,payload)};retry=null};data=livingReadWithRetry{api.property(s,"list")};if(op!="list"){message=t[23];if(op=="create_unit")label="";if(op=="confirm_payment"){confirm=false;reference="";amount=""}}}catch(e:CancellationException){throw e}catch(_:Exception){message=t[24]}finally{busy=false}}
 }
 val mediaCopy=when(locale){"en"->listOf("Private unit photos","Add photo","Open photo","Profile history","Close photo");"ff-CM"->listOf("Nate suudu cuuɗiiɗe","Ɓeydu natal","Uddit natal","Aslol fiilde","Udditu natal");else->listOf("Photos privées du logement","Ajouter une photo","Ouvrir la photo","Historique des fiches","Fermer la photo")}
 val ctx=LocalContext.current;var photoTarget by draft.photoTarget;var photoRetry by draft.photoRetry;var photoViewId by remember{mutableStateOf("")};var photoBitmap by remember{mutableStateOf<android.graphics.Bitmap?>(null)}
 val pickPhoto=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null&&!busy&&photoTarget.isNotBlank()){val target=photoTarget;busy=true;scope.launch{try{val pair=withContext(Dispatchers.IO){val mime=ctx.contentResolver.getType(uri)?:error("mime");require(mime in setOf("image/jpeg","image/png"));val bytes=requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(8192);while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=2097152);out.write(buf,0,n)};out.toByteArray()};require(bytes.isNotEmpty());mime to Base64.encodeToString(bytes,Base64.NO_WRAP)};val key=target+pair.second;val id=photoRetry?.takeIf{it.first==key}?.second?:UUID.randomUUID().toString();photoRetry=key to id;withContext(Dispatchers.IO){api.property(s,"unit_photo_put",JSONObject().put("unit_id",target).put("photo_id",id).put("mime",pair.first).put("content",pair.second))};photoRetry=null;data=livingReadWithRetry{api.property(s,"list")};message=t[23]}catch(e:CancellationException){throw e}catch(_:Exception){message=t[24]}finally{busy=false}}}}
 fun openPhoto(unitId:String,id:String){if(busy)return;busy=true;scope.launch{try{val bitmap=withContext(Dispatchers.IO){val r=api.property(s,"unit_photo_get",JSONObject().put("unit_id",unitId).put("photo_id",id));require(r.getString("mime") in setOf("image/jpeg","image/png"));val b=Base64.decode(r.getString("content"),Base64.DEFAULT);val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeByteArray(b,0,b.size,bounds);require(bounds.outWidth>0&&bounds.outHeight>0);var sample=1;while(bounds.outWidth/sample>2048||bounds.outHeight/sample>2048)sample*=2;requireNotNull(BitmapFactory.decodeByteArray(b,0,b.size,BitmapFactory.Options().apply{inSampleSize=sample}))};photoBitmap=bitmap;photoViewId=id}catch(e:CancellationException){throw e}catch(_:Exception){message=t[24]}finally{busy=false}}}
 fun rows(key:String):List<JSONObject>{val a=data?.optJSONArray(key)?:return emptyList();return (0 until a.length()).map{a.getJSONObject(it)}}
 fun money(v:String)=v.toLongOrNull()?.let{it in 1L..1000000000L}==true
 @Composable fun choice(title:String,items:List<JSONObject>,selected:String,set:(String)->Unit,name:(JSONObject)->String){Text(title,style=MaterialTheme.typography.titleMedium);items.forEach{r->val id=r.getString("id");LivingChoice(name(r),selected==id,!busy,{set(id)},Modifier.fillMaxWidth().testTag("property-choice-"+id))}}
 @Composable fun field(i:Int,v:String,set:(String)->Unit){OutlinedTextField(v,set,label={Text(t[i])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("property-field-"+i).then(when(i){7->Modifier.livingFocusTarget(setOf("unit"),focusRequest);19->Modifier.livingFocusTarget(setOf("receipt"),focusRequest);else->Modifier}))}
 @Composable fun workspaceTab0(){
  choice(t[6],rows("sites"),site,{site=it},{it.getString("name")});field(7,label){label=it};Button(enabled=!busy&&site.isNotEmpty()&&label.isNotBlank(),modifier=Modifier.testTag("property-create-unit"),onClick={run("create_unit",JSONObject().put("site_id",site).put("label",label.trim()))}){Text(t[8])};choice(renameCopy[0],rows("units"),renameUnit,{renameUnit=it;renameLabel=rows("units").find{r->r.getString("id")==it}?.getString("label")?:""},{it.getString("label")});OutlinedTextField(renameLabel,{renameLabel=it.take(120)},label={Text(renameCopy[1])},enabled=!busy,modifier=Modifier.testTag("property-rename-label"));Button(enabled=!busy&&renameUnit.isNotBlank()&&renameLabel.isNotBlank()&&renameLabel.trim()!=rows("units").find{it.getString("id")==renameUnit}?.getString("label"),onClick={run("rename_unit",JSONObject().put("unit_id",renameUnit).put("label",renameLabel.trim()))}){Text(renameCopy[2])};Text(areaCopy[1]);val areas=rows("unit_profiles").map{it.optString("neighborhood").trim()}.filter{it.isNotBlank()}.distinct().sorted();(listOf("" to areaCopy[2],"__none__" to areaCopy[3])+areas.map{"area:"+it to it}).forEach{(key,name)->Row{RadioButton(neighborhoodFilter==key,{neighborhoodFilter=key},enabled=!busy);Text(name)}};rows("units").filter{u->val n=rows("unit_profiles").find{it.getString("unit_id")==u.getString("id")}?.optString("neighborhood")?:"";neighborhoodFilter.isBlank()||(if(neighborhoodFilter=="__none__")n.isBlank() else neighborhoodFilter=="area:"+n)}.forEach{Text(it.getString("label"))};OutlinedButton(enabled=!busy,onClick={buildingOpen=!buildingOpen}){Text(bp[0])};if(buildingOpen){choice(bp[1],rows("sites"),buildingSite,{buildingSite=it},{it.getString("name")});OutlinedTextField(buildingName,{buildingName=it.take(120)},label={Text(bp[2])},enabled=!busy);OutlinedTextField(buildingAddress,{buildingAddress=it.take(250)},label={Text(bp[3])},enabled=!busy);Button(enabled=!busy&&buildingSite.isNotBlank()&&buildingName.trim().length>=2,onClick={run("create_building",JSONObject().put("site_id",buildingSite).put("name",buildingName.trim()).put("address",buildingAddress.trim()))}){Text(bp[4])};rows("buildings").forEach{Text(it.getString("name")+" — "+it.getString("address"))}};OutlinedButton(enabled=!busy,onClick={profileOpen=!profileOpen}){Text(bp[5])};if(profileOpen){choice(bp[6],rows("units"),profileUnit,{id->profileUnit=id;val p=rows("unit_profiles").find{it.getString("unit_id")==id};profileBuilding=if(p==null||p.isNull("building_id"))"" else p.getString("building_id");profileAddress=p?.optString("address")?:"";profileType=p?.optString("property_type")?:"";profileRooms=if(p==null||p.isNull("room_count"))"" else p.getInt("room_count").toString();profileEquipment=p?.optString("equipment")?:"";neighborhood=p?.optString("neighborhood")?:""},{it.getString("label")});choice(bp[7],rows("buildings").filter{b->b.getString("site_id")==rows("units").find{it.getString("id")==profileUnit}?.getString("site_id")},profileBuilding,{profileBuilding=it},{it.getString("name")});OutlinedButton(enabled=!busy&&profileUnit.isNotBlank(),onClick={profileBuilding=""}){Text("—")};OutlinedTextField(profileAddress,{profileAddress=it.take(250)},label={Text(bp[8])},enabled=!busy);OutlinedTextField(neighborhood,{neighborhood=it.take(120)},label={Text(areaCopy[0])},enabled=!busy&&profileUnit.isNotBlank());OutlinedTextField(profileType,{profileType=it.take(80)},label={Text(bp[9])},enabled=!busy);OutlinedTextField(profileRooms,{profileRooms=it.take(4)},label={Text(bp[10])},enabled=!busy);OutlinedTextField(profileEquipment,{profileEquipment=it.take(1000)},label={Text(bp[11])},enabled=!busy);Button(enabled=!busy&&profileUnit.isNotBlank()&&(profileRooms.isBlank()||(profileRooms.toIntOrNull()?:-1) in 0..1000),onClick={run("save_unit_profile",JSONObject().put("unit_id",profileUnit).put("building_id",if(profileBuilding.isBlank())JSONObject.NULL else profileBuilding).put("address",profileAddress).put("property_type",profileType).put("room_count",profileRooms.toIntOrNull()?:JSONObject.NULL).put("equipment",profileEquipment).put("neighborhood",neighborhood.trim()))}){Text(bp[12])};if(profileUnit.isNotBlank()){Text(mediaCopy[3]);rows("unit_profile_history").filter{it.getString("unit_id")==profileUnit}.forEach{r->Text(r.getString("created_at")+" — "+r.optString("address")+" — "+r.optString("neighborhood").ifBlank{areaCopy[3]}+" — "+r.optString("property_type")+" — "+(if(r.isNull("room_count"))"—" else r.getInt("room_count").toString())+" — "+r.optString("equipment")+" — "+(rows("buildings").find{it.getString("id")==r.optString("building_id")}?.getString("name")?:"—"))};Text(mediaCopy[0]);Button(enabled=!busy,onClick={photoTarget=profileUnit;pickPhoto.launch(arrayOf("image/jpeg","image/png"))}){Text(mediaCopy[1])};rows("unit_photos").filter{it.getString("unit_id")==profileUnit}.forEach{r->Text(r.getString("created_at")+" — "+r.getInt("byte_count"));Button(enabled=!busy,onClick={openPhoto(profileUnit,r.getString("id"))}){Text(mediaCopy[2])};if(photoViewId==r.getString("id")){photoBitmap?.let{Image(it.asImageBitmap(),contentDescription=mediaCopy[0],modifier=Modifier.fillMaxWidth().heightIn(max=320.dp))};OutlinedButton(onClick={photoBitmap=null;photoViewId=""}){Text(mediaCopy[4])}}}}}
 }
 @Composable fun workspaceTab1(){
  choice(t[9],rows("units"),unit,{unit=it;member=""},{it.getString("label")});val siteId=rows("units").find{it.getString("id")==unit}?.getString("site_id");choice(t[10],rows("memberships").filter{it.getString("site_id")==siteId},member,{member=it},{it.getString("name")});field(11,start){start=it};field(12,end){end=it};field(13,rent){rent=it};Button(enabled=!busy&&unit.isNotEmpty()&&member.isNotEmpty()&&start.isNotEmpty()&&end>=start&&money(rent),onClick={run("create_lease",JSONObject().put("unit_id",unit).put("membership_id",member).put("starts_on",start).put("ends_on",end).put("monthly_rent",rent.toLong()))}){Text(t[14])};rows("leases").forEach{leaseRow->LivingRecord{Text(leaseRow.getString("starts_on")+" — "+leaseRow.getString("ends_on")+" — "+leaseRow.getLong("monthly_rent")+" FCFA",style=MaterialTheme.typography.bodyLarge)}}
 }
 @Composable fun workspaceTab2(){
  choice(t[15],rows("leases"),lease,{lease=it},{it.getString("starts_on")+" — "+it.getLong("monthly_rent")+" FCFA"});field(16,date){date=it};Button(enabled=!busy&&lease.isNotEmpty()&&date.isNotEmpty(),onClick={run("create_due",JSONObject().put("lease_id",lease).put("due_on",date))}){Text(t[17])};OutlinedTextField(through,{through=it},modifier=Modifier.testTag("property-schedule-through"),label={Text(if(locale=="en")"Schedule through" else if(locale=="ff-CM")"Timmirde" else "Fin de l’échéancier")},enabled=!busy);OutlinedTextField(day,{day=it},modifier=Modifier.testTag("property-schedule-day"),label={Text(if(locale=="en")"Monthly due day" else if(locale=="ff-CM")"Ñalngu lewru" else "Jour mensuel d’échéance")},enabled=!busy);Button(enabled=!busy&&lease.isNotEmpty()&&date.isNotEmpty()&&through>=date&&(day.toIntOrNull()?:0) in 1..31,onClick={run("generate_schedule",JSONObject().put("lease_id",lease).put("from",date).put("through",through).put("day",day.toInt()))}){Text(if(locale=="en")"Generate schedule" else if(locale=="ff-CM")"Sos ñalɗi" else "Générer l’échéancier")};rows("dues").forEach{dueRow->LivingRecord{Text(dueRow.getString("due_on")+" — "+t[25]+" : "+dueRow.getLong("balance")+" FCFA",style=MaterialTheme.typography.bodyLarge)}};Text(if(locale=="en")"Opening arrears" else if(locale=="ff-CM")"Njoɓdi ɓooyɗi" else "Arriérés antérieurs");OutlinedTextField(historicAmount,{historicAmount=it},label={Text(if(locale=="en")"Amount" else "Montant")},enabled=!busy);OutlinedTextField(evidence,{evidence=it.take(500)},label={Text(if(locale=="en")"Evidence note" else "Justificatif / référence")},enabled=!busy);Button(enabled=!busy&&lease.isNotEmpty()&&date.isNotEmpty()&&money(historicAmount)&&evidence.trim().length>=10,onClick={run("import_arrears",JSONObject().put("lease_id",lease).put("due_on",date).put("amount",historicAmount.toLong()).put("evidence_note",evidence.trim()))}){Text(if(locale=="en")"Import arrears" else "Reprendre les arriérés")};rows("arrears").forEach{Text((if(locale=="en")"Overdue: " else "Arriérés : ")+it.getLong("outstanding")+" FCFA")}
 }
 @Composable fun workspaceTab3(){
  val openDues=rows("dues").filter{it.getLong("balance")>0}
  val selectedDue=openDues.firstOrNull{it.getString("id")==due}
  val captions=when(locale){
   "en"->listOf("Select an instalment","Payment method","Cash","No instalments to collect","Payments and documents")
   "ar"->listOf("اختيار الاستحقاق","طريقة الدفع","نقدًا","لا توجد مستحقات للتحصيل","المدفوعات والمستندات")
   "ff-CM"->listOf("Suɓo ñalngu","Laawol njoɓdi","Ceede e junngo","Alaa ñalɗi jaɓɓeteeɗi","Njoɓdi e ɗereeji")
   else->listOf("Choisir une échéance","Moyen de paiement","Espèces","Aucune échéance à encaisser","Encaissements et justificatifs")
  }
  if(openDues.isEmpty()){
   LivingRecord(Modifier.testTag("owner-collection-empty")){Text(captions[3],style=MaterialTheme.typography.titleMedium)}
  }else{
   var showDues by remember{mutableStateOf(false)}
   var showMethods by remember{mutableStateOf(false)}
   val methods=listOf("cash" to captions[2],"mtn_momo" to "MTN MoMo","orange_money" to "Orange Money")
   fun dueLabel(row:JSONObject)=row.getString("due_on")+" · "+loyableHomeMoney(row.getLong("balance"),locale)
   LivingRecord(Modifier.testTag("owner-collection-form")){
    Text(when(locale){"en"->"New payment";"ar"->"دفعة جديدة";"ff-CM"->"Njoɓdi heseri";else->"Nouvel encaissement"},style=MaterialTheme.typography.titleMedium)
    Box(Modifier.fillMaxWidth()){
     OutlinedButton(enabled=!busy,onClick={showDues=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collection-due")){
      Text(selectedDue?.let(::dueLabel)?:captions[0])
     }
     DropdownMenu(expanded=showDues,onDismissRequest={showDues=false},modifier=Modifier.heightIn(max=320.dp)){
      openDues.forEach{row->
       val id=row.getString("id")
       DropdownMenuItem(text={Text(dueLabel(row))},enabled=!busy,onClick={if(due!=id)confirm=false;due=id;showDues=false},
        modifier=Modifier.testTag("property-choice-"+id))
      }
     }
    }
    OutlinedTextField(amount,{amount=it;confirm=false},label={Text(t[19])},enabled=!busy,singleLine=true,
     keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),
     modifier=Modifier.fillMaxWidth().testTag("property-field-19").livingFocusTarget(setOf("receipt"),focusRequest))
    Box(Modifier.fillMaxWidth()){
     OutlinedButton(enabled=!busy,onClick={showMethods=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collection-method")){
      Text(captions[1]+" : "+(methods.firstOrNull{it.first==channel}?.second?:captions[2]))
     }
     DropdownMenu(expanded=showMethods,onDismissRequest={showMethods=false}){
      methods.forEach{(id,name)->DropdownMenuItem(text={Text(name)},enabled=!busy,
       onClick={if(channel!=id)confirm=false;channel=id;showMethods=false})}
     }
    }
    OutlinedTextField(reference,{reference=it;confirm=false},label={Text(t[20])},enabled=!busy,singleLine=true,
     modifier=Modifier.fillMaxWidth().testTag("property-field-20"))
    Row(Modifier.fillMaxWidth(),verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
     Checkbox(confirm,{confirm=it},enabled=!busy,modifier=Modifier.testTag("property-confirm"))
     Text(t[21],style=MaterialTheme.typography.bodyMedium)
    }
    Button(modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collection-submit"),
     enabled=!busy&&selectedDue!=null&&money(amount)&&reference.isNotBlank()&&confirm,
     onClick={run("confirm_payment",JSONObject().put("due_id",due).put("amount",amount.toLong()).put("channel",channel).put("reference",reference.trim()))}){Text(t[22])}
   }
  }
  val payments=rows("payments")
  val receipts=rows("quittances")
  if(payments.isNotEmpty()||receipts.isNotEmpty())LivingSectionTitle(captions[4],compact=true)
  payments.forEach{r->key(r.getString("id")){LivingRecord{
   Text(r.getString("reference")+" — "+r.getLong("amount")+" FCFA",style=MaterialTheme.typography.titleMedium)
   if(!r.isNull("lookup_id"))ReceiptArchive(api,s,locale,r.getString("lookup_id"))
  }}}
  receipts.forEach{q->key("qt-"+q.getString("id")){LivingRecord{
   Text((if(locale=="en")"Rent discharge" else if(locale=="ff-CM")"Ɗerewol njoɓdi" else "Quittance de loyer")+" — "+q.getString("period")+" — "+q.getString("unit"),style=MaterialTheme.typography.titleMedium)
   ReceiptArchive(api,s,locale,q.getString("lookup_id"),true)
  }}}
 }
 @Composable fun workspaceTab4(){
  OutlinedTextField(tenantSearch,{tenantSearch=it;tenantId="";phone="";contactName="";contactPhone="";tenantEmail="";civilite=""},label={Text(tenantCopy[1])},enabled=!busy,modifier=Modifier.testTag("tenant-record-search"))
    val tenantRows=rows("tenant_directory").filter{it.getString("name").contains(tenantSearch.trim(),ignoreCase=true)}
    choice(tenantCopy[2],tenantRows,tenantId,{id->tenantId=id;val r=tenantRows.find{it.getString("id")==id};phone=r?.optString("phone")?:"";contactName=r?.optString("contact_name")?:"";contactPhone=r?.optString("contact_phone")?:"";tenantEmail=r?.optString("email")?:"";civilite=r?.optString("civilite")?:""},{r->r.getString("name")+" — "+(rows("sites").find{it.getString("id")==r.getString("site_id")}?.getString("name")?:"—")})
    if(tenantRows.isEmpty())Text(tenantCopy[10])
    tenantRows.find{it.getString("id")==tenantId}?.let{r->Text(if(r.optBoolean("editable"))tenantCopy[9] else tenantCopy[8])
     if(r.optBoolean("editable")){
      OutlinedTextField(phone,{phone=it.take(16)},label={Text(tenantCopy[3])},enabled=!busy,modifier=Modifier.testTag("tenant-record-phone"))
      OutlinedTextField(tenantEmail,{tenantEmail=it.take(254)},label={Text(emailCopy[0])},enabled=!busy);Text(emailCopy[1]);listOf("","m","mme","mlle").forEachIndexed{i,v->Row{RadioButton(civilite==v,{civilite=v},enabled=!busy,modifier=Modifier.testTag("tenant-civilite-"+v));Text(emailCopy[i+2])}}
      OutlinedTextField(contactName,{contactName=it.take(120)},label={Text(tenantCopy[4])},enabled=!busy,modifier=Modifier.testTag("tenant-record-contact-name"))
      OutlinedTextField(contactPhone,{contactPhone=it.take(16)},label={Text(tenantCopy[5])},enabled=!busy,modifier=Modifier.testTag("tenant-record-contact-phone"))
      Button(enabled=!busy&&validPhone(phone.trim())&&validPhone(contactPhone.trim())&&(contactName.isBlank()==contactPhone.isBlank())&&(tenantEmail.isBlank()||android.util.Patterns.EMAIL_ADDRESS.matcher(tenantEmail.trim()).matches()),onClick={run("save_tenant_contact",JSONObject().put("membership_id",tenantId).put("phone",phone.trim()).put("contact_name",contactName.trim()).put("contact_phone",contactPhone.trim()).put("email",tenantEmail.trim()).put("civilite",civilite))}){Text(tenantCopy[6])}
      Text(r.optString("phone")+" "+r.optString("contact_name")+" "+r.optString("contact_phone"))
     }
     Text(tenantCopy[7]);rows("leases").filter{it.getString("membership_id")==tenantId}.forEach{l->Text((rows("units").find{it.getString("id")==l.getString("unit_id")}?.getString("label")?:"—")+" — "+l.getString("starts_on")+" / "+l.getString("ends_on")+" — "+l.getLong("monthly_rent")+" FCFA")}
    }
 }
 if(s.role=="owner"){
  // Keep the form mounted for drafts, but retry a missing snapshot when its route opens.
  LaunchedEffect(s.access,autoLoad,loadEpoch,focusRequest){
   if(autoLoad && data==null){
    snapshotFlow{busy}.first{!it}
    if(data==null)run("list")
   }
  }
  if(showOverview)OwnerRentPhoto(data,locale,busy)
 }
 LivingSectionTitle(t[0]);Button(enabled=!busy,onClick={run("list")},modifier=Modifier.testTag(if(availableTabs.contains(0))"property-list-refresh" else "finance-list-refresh")){Text(t[1])}
 if(busy&&data==null)LivingListSkeleton()
 if(data!=null){
  if(0 in availableTabs)Spacer(Modifier.height(1.dp).testTag("property-snapshot-ready"))
  LivingDestinationGrid(availableTabs,modifier=Modifier.testTag("living-property-destinations")){ i,tile ->
   LivingChoice(if(i==4)tenantCopy[0] else t[i+2],tab==i,!busy,{tab=i;message=""},tile.testTag("property-workspace-tab-"+i))
  }
  when(tab){
   0->workspaceTab0()
   1->workspaceTab1()
   2->workspaceTab2()
   3->workspaceTab3()
   4->workspaceTab4()
  }
 }
 if(showFinance)data?.let{PropertyFinance(api,s,it,locale,busy,focusRequest=focusRequest){op,payload->run(op,payload)}}
 if(message.isNotEmpty())Text(message);Spacer(Modifier.height(12.dp))
}
