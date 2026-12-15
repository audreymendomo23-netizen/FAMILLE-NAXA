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
import androidx.compose.ui.Alignment
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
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
 val leaseInspectionUnit=mutableStateOf("")
 val leaseEditorOpen=mutableStateOf(false)
 val createOpen=mutableStateOf(false)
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
 val inventorySearch=mutableStateOf("")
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
 @Composable fun compactChoice(label:String,tag:String,items:List<JSONObject>,selected:String,display:(JSONObject)->String,modifier:Modifier=Modifier.fillMaxWidth(),singleLine:Boolean=false,onSelect:(String)->Unit){
  var open by remember{mutableStateOf(false)}
  Box(modifier){
   OutlinedButton(enabled=!busy&&items.isNotEmpty(),onClick={open=true},
    modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag(tag),
    contentPadding=if(singleLine)PaddingValues(horizontal=10.dp,vertical=8.dp) else ButtonDefaults.ContentPadding){
    val value=items.firstOrNull{it.getString("id")==selected}?.let(display)?:label
    if(singleLine)Text(value,maxLines=1,overflow=TextOverflow.Ellipsis) else Text(value)
   }
   DropdownMenu(expanded=open,onDismissRequest={open=false},modifier=Modifier.heightIn(max=320.dp)){
    items.forEach{item->
     val id=item.getString("id")
     DropdownMenuItem(text={Text(display(item))},enabled=!busy,onClick={onSelect(id);open=false},modifier=Modifier.testTag("property-choice-"+id))
    }
   }
  }
 }
 var leaseInspectionUnit by draft.leaseInspectionUnit
 val propertyCopy=when(locale){
   "en"->listOf("New property","Close form","Edit a property name","Properties","No property","No property in this neighborhood")
   "ar"->listOf("مسكن جديد","إغلاق النموذج","تعديل اسم المسكن","المساكن","لا توجد مساكن","لا توجد مساكن في هذا الحي")
   "ff-CM"->listOf("Suudu kesu","Uddu ɗerewol","Waylu innde suudu","Suuɗi","Alaa suudu","Alaa suudu e nokku oo")
   else->listOf("Nouveau logement","Fermer le formulaire","Modifier le nom d’un logement","Logements","Aucun logement enregistré","Aucun logement dans ce quartier")
  }
 var createOpen by draft.createOpen
 @Composable fun workspaceCreate(){
  val copy=propertyCopy
  val sites=rows("sites")
  LaunchedEffect(focusRequest){if(focusRequest?.first=="unit")createOpen=true}
  if(!createOpen){
   Button(enabled=!busy,onClick={createOpen=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-property-create-toggle")){Text(copy[0])}
  }else{
   Column(Modifier.fillMaxWidth().testTag("owner-property-create-panel"),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text(copy[0],style=MaterialTheme.typography.titleMedium)
    @Composable fun sitePicker(modifier:Modifier,oneLine:Boolean=false){
     compactChoice(t[6],"owner-property-site",sites,site,{it.getString("name")},modifier=modifier,singleLine=oneLine){site=it}
    }
    @Composable fun propertyName(modifier:Modifier,compact:Boolean=false){
     val shortName=when(locale){"en"->"Name";"ar"->"الاسم";"ff-CM"->"Innde";else->"Nom"}
     OutlinedTextField(label,{label=it},label={
      if(compact)Text(shortName,maxLines=1,modifier=Modifier.semantics{contentDescription=t[7]}) else Text(t[7])
     },enabled=!busy,singleLine=true,
      modifier=modifier.testTag("property-field-7").livingFocusTarget(setOf("unit"),focusRequest))
    }
    BoxWithConstraints(Modifier.fillMaxWidth()){
     if(maxWidth>=264.dp&&LocalDensity.current.fontScale<=1.15f){
      Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
       sitePicker(Modifier.weight(.44f),true)
       propertyName(Modifier.weight(.56f),compact=true)
      }
     }else{
      Column(verticalArrangement=Arrangement.spacedBy(4.dp)){
       sitePicker(Modifier.fillMaxWidth())
       propertyName(Modifier.fillMaxWidth())
      }
     }
    }
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(4.dp)){
     Button(enabled=!busy&&sites.any{it.getString("id")==site}&&label.isNotBlank(),
      modifier=Modifier.weight(1f).heightIn(min=48.dp).testTag("property-create-unit"),
      onClick={run("create_unit",JSONObject().put("site_id",site).put("label",label.trim()))},
      colors=ButtonDefaults.buttonColors(containerColor=MaterialTheme.colorScheme.tertiary,contentColor=MaterialTheme.colorScheme.onTertiary)){Text(t[8])}
     IconButton(enabled=!busy,onClick={createOpen=false},
      modifier=Modifier.size(48.dp).testTag("owner-property-create-close").semantics{contentDescription=copy[1]}){Text("×",style=MaterialTheme.typography.titleLarge)}
    }
   }
  }
 }
 @Composable fun workspaceTab0(){
  val copy=propertyCopy
  val units=rows("units")
  val sites=rows("sites")
  var inventorySearch by draft.inventorySearch
  val inventoryCopy=when(locale){
   "en"->listOf("Search properties","No matching properties","Clear filters","Properties shown")
   "ar"->listOf("البحث عن مسكن","لا توجد مساكن مطابقة","مسح عوامل التصفية","المساكن المعروضة")
   "ff-CM"->listOf("Yiylo suudu","Alaa suudu yahduɗo","Momtu ceerndirɗe","Suuɗi kolliraaɗi")
   else->listOf("Rechercher un logement","Aucun logement ne correspond à la recherche","Effacer les filtres","Logements affichés")
  }
  val siteNames=sites.associate{it.getString("id") to it.optString("name")}
  val search=inventorySearch.trim()
  val filtersActive=search.isNotEmpty()||neighborhoodFilter.isNotBlank()
  val profiles=rows("unit_profiles").associateBy{it.getString("unit_id")}
  val areas=profiles.values.map{it.optString("neighborhood").trim()}.filter{it.isNotBlank()}.distinct().sorted()
  val filters=listOf("" to areaCopy[2],"__none__" to areaCopy[3])+areas.map{"area:"+it to it}
  val filtered=units.filter{unitRow->
   val neighborhood=profiles[unitRow.getString("id")]?.optString("neighborhood")?.trim().orEmpty()
   val matchesNeighborhood=neighborhoodFilter.isBlank() || if(neighborhoodFilter=="__none__")neighborhood.isBlank() else neighborhoodFilter=="area:"+neighborhood
   val siteName=siteNames[unitRow.optString("site_id")].orEmpty()
   matchesNeighborhood&&(search.isEmpty()||listOf(unitRow.optString("label"),siteName,neighborhood).any{it.contains(search,ignoreCase=true)})
  }
  var filterOpen by remember{mutableStateOf(false)}
  var renameOpen by remember{mutableStateOf(false)}
  var inspectedId by remember{mutableStateOf("")}
  LivingSectionTitle(copy[3],compact=true)
  Column(Modifier.fillMaxWidth().testTag("owner-property-inventory"),verticalArrangement=Arrangement.spacedBy(8.dp)){
   if(units.isNotEmpty()){
    OutlinedTextField(inventorySearch,{inventorySearch=it.take(120)},singleLine=true,enabled=!busy,label={Text(inventoryCopy[0])},
     modifier=Modifier.fillMaxWidth().testTag("owner-property-search"))
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
     Text(inventoryCopy[3]+" : "+filtered.size+" / "+units.size,Modifier.weight(1f).testTag("owner-property-visible-count"),style=MaterialTheme.typography.bodySmall)
     if(filtersActive)TextButton(enabled=!busy,onClick={inventorySearch="";neighborhoodFilter=""},
      modifier=Modifier.heightIn(min=48.dp).testTag("owner-property-clear-filters")){Text(inventoryCopy[2])}
    }
    Box(Modifier.fillMaxWidth()){
     OutlinedButton(enabled=!busy,onClick={filterOpen=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-property-neighborhood")){
      Text(areaCopy[1]+" : "+(filters.firstOrNull{it.first==neighborhoodFilter}?.second?:areaCopy[2]))
     }
     DropdownMenu(expanded=filterOpen,onDismissRequest={filterOpen=false},modifier=Modifier.heightIn(max=320.dp)){
      filters.forEach{(key,name)->DropdownMenuItem(text={Text(name)},enabled=!busy,onClick={neighborhoodFilter=key;filterOpen=false})}
     }
    }
   }
   if(filtered.isEmpty())LivingRecord(Modifier.testTag("owner-property-empty")){
    Text(if(units.isEmpty())copy[4] else if(search.isNotEmpty())inventoryCopy[1] else copy[5],style=MaterialTheme.typography.titleMedium)
   }
   filtered.forEach{unitRow->
    val id=unitRow.getString("id")
    key(id){OutlinedCard(onClick={inspectedId=id},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-property-unit-"+id)){
     Column(Modifier.fillMaxWidth().padding(10.dp),verticalArrangement=Arrangement.spacedBy(2.dp)){
     Text(unitRow.getString("label"),style=MaterialTheme.typography.titleMedium)
     val profile=profiles[id]
     val location=listOfNotNull(
      sites.firstOrNull{it.getString("id")==unitRow.optString("site_id")}?.optString("name")?.takeIf{it.isNotBlank()},
      profile?.optString("neighborhood")?.takeIf{it.isNotBlank()}
     ).joinToString(" · ")
     if(location.isNotBlank())Text(location,style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
     }
    }}
   }
  }
  units.firstOrNull{it.optString("id")==inspectedId}?.let{unit->
   val unitId=unit.getString("id")
   val profile=profiles[unitId]
   val photo=rows("unit_photos").firstOrNull{it.optString("unit_id")==unitId}?.optString("id").orEmpty()
   OwnerPropertyStory(api,s,locale,unitId,unit.optString("label"),profile,photo,
    onDismiss={inspectedId=""},
    onLease={if(leaseInspectionUnit!=unitId)draft.leaseEditorOpen.value=false;leaseInspectionUnit=unitId;inspectedId="";tab=1;message=""})
  }
  TextButton(enabled=!busy&&units.isNotEmpty(),onClick={renameOpen=!renameOpen},
   modifier=Modifier.heightIn(min=48.dp).testTag("owner-property-rename-toggle")){Text(copy[2])}
  if(renameOpen){
   LivingRecord{
    compactChoice(renameCopy[0],"owner-property-rename-choice",units,renameUnit,{it.getString("label")}){id->
     renameUnit=id;renameLabel=units.firstOrNull{it.getString("id")==id}?.getString("label").orEmpty()
    }
    OutlinedTextField(renameLabel,{renameLabel=it.take(120)},label={Text(renameCopy[1])},enabled=!busy,singleLine=true,
     modifier=Modifier.fillMaxWidth().testTag("property-rename-label"))
    val original=units.firstOrNull{it.getString("id")==renameUnit}?.getString("label")
    Button(enabled=!busy&&original!=null&&renameLabel.isNotBlank()&&renameLabel.trim()!=original,
     modifier=Modifier.fillMaxWidth().heightIn(min=48.dp),
     onClick={run("rename_unit",JSONObject().put("unit_id",renameUnit).put("label",renameLabel.trim()))}){Text(renameCopy[2])}
   }
  }
  val detailsCopy=when(locale){
   "en"->listOf("New building","Additional details","No buildings","No photos yet","No profile changes yet","Not linked to a building")
   "ar"->listOf("مبنى جديد","تفاصيل إضافية","لا توجد مبانٍ","لا توجد صور","لا توجد تغييرات بعد","غير مرتبط بمبنى")
   "ff-CM"->listOf("Cuɓorgal kesal","Humpito goɗɗo","Alaa cuɓoraaɗi","Alaa nate","Alaa bayle","Jokkaaka e cuɓorgal")
   else->listOf("Nouvel immeuble","Détails complémentaires","Aucun immeuble enregistré","Aucune photo","Aucune modification enregistrée","Sans immeuble de rattachement")
  }
  val buildings=rows("buildings")
  val selectedUnit=units.firstOrNull{it.getString("id")==profileUnit}
  val eligibleBuildings=buildings.filter{it.getString("site_id")==selectedUnit?.getString("site_id")}
  var addingBuilding by remember{mutableStateOf(false)}
  var extraOpen by remember(profileUnit){mutableStateOf(false)}
  var historyOpen by remember(profileUnit){mutableStateOf(false)}
  var photosOpen by remember(profileUnit){mutableStateOf(false)}
  OutlinedButton(enabled=!busy,onClick={buildingOpen=!buildingOpen},
   modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-property-buildings-toggle")){Text(bp[0])}
  if(buildingOpen){
   LivingRecord(Modifier.testTag("owner-property-buildings")){
    if(buildings.isEmpty()) Text(detailsCopy[2])
    buildings.forEach{row->
     Text(row.getString("name"),style=MaterialTheme.typography.titleSmall)
     row.optString("address").takeIf{it.isNotBlank()}?.let{Text(it,style=MaterialTheme.typography.bodySmall)}
    }
    TextButton(enabled=!busy,onClick={addingBuilding=!addingBuilding},modifier=Modifier.heightIn(min=48.dp)){Text(detailsCopy[0])}
    if(addingBuilding){
     compactChoice(bp[1],"owner-building-site",sites,buildingSite,{it.getString("name")}){buildingSite=it}
     OutlinedTextField(buildingName,{buildingName=it.take(120)},label={Text(bp[2])},enabled=!busy,modifier=Modifier.fillMaxWidth())
     OutlinedTextField(buildingAddress,{buildingAddress=it.take(250)},label={Text(bp[3])},enabled=!busy,modifier=Modifier.fillMaxWidth())
     Button(enabled=!busy&&sites.any{it.getString("id")==buildingSite}&&buildingName.trim().length>=2,
      onClick={run("create_building",JSONObject().put("site_id",buildingSite).put("name",buildingName.trim()).put("address",buildingAddress.trim()))},
      modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(bp[4])}
    }
   }
  }
  OutlinedButton(enabled=!busy,onClick={profileOpen=!profileOpen},
   modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-property-profile-toggle")){Text(bp[5])}
  if(profileOpen){
   LivingRecord(Modifier.testTag("owner-property-profile")){
    compactChoice(bp[6],"owner-profile-unit",units,profileUnit,{it.getString("label")}){id->
     if(id!=profileUnit){
      profileUnit=id
      val row=profiles[id]
      profileBuilding=if(row==null||row.isNull("building_id"))"" else row.getString("building_id")
      profileAddress=row?.optString("address").orEmpty()
      profileType=row?.optString("property_type").orEmpty()
      profileRooms=if(row==null||row.isNull("room_count"))"" else row.getInt("room_count").toString()
      profileEquipment=row?.optString("equipment").orEmpty()
      neighborhood=row?.optString("neighborhood").orEmpty()
      photoBitmap=null
      photoViewId=""
     }
    }
    if(selectedUnit!=null){
     OutlinedTextField(profileAddress,{profileAddress=it.take(250)},label={Text(bp[8])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("owner-profile-address"))
     OutlinedTextField(neighborhood,{neighborhood=it.take(120)},label={Text(areaCopy[0])},enabled=!busy,modifier=Modifier.fillMaxWidth())
     TextButton(enabled=!busy,onClick={extraOpen=!extraOpen},modifier=Modifier.heightIn(min=48.dp).testTag("owner-profile-extra-toggle")){Text(detailsCopy[1])}
     if(extraOpen){
      compactChoice(bp[7],"owner-profile-building",eligibleBuildings,profileBuilding,{it.getString("name")}){profileBuilding=it}
      if(profileBuilding.isNotBlank())TextButton(enabled=!busy,onClick={profileBuilding=""},modifier=Modifier.heightIn(min=48.dp)){Text(detailsCopy[5])}
      OutlinedTextField(profileType,{profileType=it.take(80)},label={Text(bp[9])},enabled=!busy,modifier=Modifier.fillMaxWidth())
      OutlinedTextField(profileRooms,{profileRooms=it.take(4)},label={Text(bp[10])},enabled=!busy,
       keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),modifier=Modifier.fillMaxWidth())
      OutlinedTextField(profileEquipment,{profileEquipment=it.take(1000)},label={Text(bp[11])},enabled=!busy,modifier=Modifier.fillMaxWidth())
     }
     Button(enabled=!busy&&(profileBuilding.isBlank()||eligibleBuildings.any{it.getString("id")==profileBuilding})&&(profileRooms.isBlank()||(profileRooms.toIntOrNull()?:-1) in 0..1000),
      onClick={run("save_unit_profile",JSONObject().put("unit_id",profileUnit).put("building_id",profileBuilding.takeIf{it.isNotBlank()}?:JSONObject.NULL).put("address",profileAddress).put("property_type",profileType).put("room_count",profileRooms.toIntOrNull()?:JSONObject.NULL).put("equipment",profileEquipment).put("neighborhood",neighborhood.trim()))},
      modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(bp[12])}
    }
   }
   if(selectedUnit!=null){
    OutlinedButton(enabled=!busy,onClick={historyOpen=!historyOpen},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-profile-history-toggle")){Text(mediaCopy[3])}
    if(historyOpen){
     val history=rows("unit_profile_history").filter{it.getString("unit_id")==profileUnit}
     LivingRecord(Modifier.testTag("owner-profile-history")){
      if(history.isEmpty())Text(detailsCopy[4])
      history.forEach{row->
       Text(row.getString("created_at"),style=MaterialTheme.typography.labelMedium)
       val place=listOf(row.optString("address"),row.optString("neighborhood")).filter{it.isNotBlank()}
       if(place.isNotEmpty())Text(place.joinToString(" · "))
       val details=listOf(row.optString("property_type"),if(row.isNull("room_count"))"" else bp[10]+": "+row.getInt("room_count"),row.optString("equipment"),buildings.find{it.getString("id")==row.optString("building_id")}?.optString("name").orEmpty()).filter{it.isNotBlank()}
       if(details.isNotEmpty())Text(details.joinToString(" · "),style=MaterialTheme.typography.bodySmall)
      }
     }
    }
    OutlinedButton(enabled=!busy,onClick={photosOpen=!photosOpen;if(!photosOpen){photoBitmap=null;photoViewId=""}},
     modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-profile-photos-toggle")){Text(mediaCopy[0])}
    if(photosOpen){
     val photos=rows("unit_photos").filter{it.getString("unit_id")==profileUnit}
     LivingRecord(Modifier.testTag("owner-profile-photos")){
      if(photos.isEmpty())Text(detailsCopy[3])
      Button(enabled=!busy,onClick={photoTarget=profileUnit;pickPhoto.launch(arrayOf("image/jpeg","image/png"))},
       modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(mediaCopy[1])}
      photos.forEach{row->
       val id=row.getString("id")
       Text(row.getString("created_at")+" · "+((row.getInt("byte_count")+1023)/1024)+" KB",style=MaterialTheme.typography.bodySmall)
       OutlinedButton(enabled=!busy,onClick={openPhoto(profileUnit,id)},modifier=Modifier.heightIn(min=48.dp).testTag("owner-profile-photo-"+id)){Text(mediaCopy[2])}
       if(photoViewId==id){
        photoBitmap?.let{Image(it.asImageBitmap(),contentDescription=mediaCopy[0],modifier=Modifier.fillMaxWidth().heightIn(max=320.dp).testTag("owner-profile-photo-preview"))}
        TextButton(onClick={photoBitmap=null;photoViewId=""},modifier=Modifier.heightIn(min=48.dp)){Text(mediaCopy[4])}
       }
      }
     }
    }
   }
  }
 }
 @Composable fun workspaceTab1(){
  val copy=when(locale){
   "en"->listOf("New lease","Select a property","Select a tenant","Existing leases")
   "ar"->listOf("عقد جديد","اختيار المسكن","اختيار المستأجر","العقود الحالية")
   "ff-CM"->listOf("Konngol kesol","Suɓo suudu","Suɓo hodɗo","Konngi jooni")
   else->listOf("Nouveau bail","Choisir un logement","Choisir un locataire","Baux enregistrés")
  }
  val leasesUi=when(locale){
   "en"->listOf("Add a property before creating a lease.","No tenant is linked to this site.","Back to properties","Leases for")
   "ar"->listOf("أضف مسكنًا قبل إنشاء العقد.","لا يوجد مستأجر مرتبط بهذا الموقع.","العودة إلى المساكن","عقود")
   "ff-CM"->listOf("Ɓeydu suudu hade sosde konngol.","Alaa hodɗo e nokku oo.","Rutto e cuuɗi","Konngi")
   else->listOf("Ajoute un logement avant de créer un bail.","Aucun locataire n’est rattaché à ce site.","Retour aux logements","Baux du logement")
  }
  val units=rows("units")
  val unitRow=units.firstOrNull{it.getString("id")==unit}
  val tenants=rows("memberships").filter{it.getString("site_id")==unitRow?.getString("site_id")}
  fun validLeaseDates():Boolean{
   val from=runCatching{java.time.LocalDate.parse(start)}.getOrNull()?:return false
   val until=runCatching{java.time.LocalDate.parse(end)}.getOrNull()?:return false
   return !until.isBefore(from)
  }
  @Composable fun leaseEditor(){LivingRecord(Modifier.testTag("owner-lease-form")){
   Text(copy[0],style=MaterialTheme.typography.titleMedium)
   compactChoice(copy[1],"owner-lease-unit",units,unit,{it.getString("label")}){if(it!=unit){unit=it;member=""}}
   compactChoice(copy[2],"owner-lease-tenant",tenants,member,{it.getString("name")}){member=it}
   if(unitRow!=null&&tenants.isEmpty())Text(leasesUi[1],style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
   field(11,start){start=it}
   field(12,end){end=it}
   OutlinedTextField(rent,{rent=it},label={Text(t[13])},enabled=!busy,singleLine=true,
    keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),modifier=Modifier.fillMaxWidth().testTag("property-field-13"))
   Button(enabled=!busy&&unitRow!=null&&tenants.any{it.getString("id")==member}&&validLeaseDates()&&money(rent),
    modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-lease-submit"),
    onClick={run("create_lease",JSONObject().put("unit_id",unit).put("membership_id",member).put("starts_on",start).put("ends_on",end).put("monthly_rent",rent.toLong()))}){Text(t[14])}
  }}
  val focusedInventory=!showOverview&&0 in availableTabs
  var formOpen by draft.leaseEditorOpen
  val inspected=units.firstOrNull{it.getString("id")==leaseInspectionUnit}
  val leases=rows("leases").filter{leaseInspectionUnit.isBlank()||it.optString("unit_id")==leaseInspectionUnit}
  if(focusedInventory){
   if(inspected!=null)Text(leasesUi[3]+" · "+inspected.getString("label"),style=MaterialTheme.typography.titleMedium)
   if(leaseInspectionUnit.isNotBlank()){
    val clear=when(locale){"en"->"See all leases";"ar"->"عرض كل العقود";"ff-CM"->"Hollu konngi fof";else->"Voir tous les baux"}
    TextButton(onClick={leaseInspectionUnit=""},modifier=Modifier.heightIn(min=48.dp)){Text(clear)}
   }
   if(units.isEmpty()){
    LivingRecord(Modifier.testTag("owner-lease-no-property")){
     Text(leasesUi[0],style=MaterialTheme.typography.bodyMedium)
     TextButton(enabled=!busy,onClick={tab=0},modifier=Modifier.heightIn(min=48.dp)){Text(leasesUi[2])}
    }
   }else{
    val toggle={
     if(!formOpen&&inspected!=null&&unit!=leaseInspectionUnit){unit=leaseInspectionUnit;member=""}
     formOpen=!formOpen
    }
    val action=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-lease-form-toggle")
    if(formOpen)OutlinedButton(onClick=toggle,enabled=!busy,modifier=action){Text(propertyCopy[1])}
    else Button(onClick=toggle,enabled=!busy,modifier=action){Text(copy[0])}
    if(livingMotionEnabled())androidx.compose.animation.AnimatedVisibility(formOpen){leaseEditor()}
    else if(formOpen)leaseEditor()
   }
  }else leaseEditor()
  if(leases.isNotEmpty())LivingSectionTitle(copy[3],compact=true)
  leases.forEach{leaseRow->key(leaseRow.getString("id")){LivingRecord{
   units.firstOrNull{it.getString("id")==leaseRow.optString("unit_id")}?.optString("label")?.let{Text(it,style=MaterialTheme.typography.titleMedium)}
   Text(loyableHomeMoney(leaseRow.getLong("monthly_rent"),locale),style=MaterialTheme.typography.titleLarge)
   Text(leaseRow.getString("starts_on")+" → "+leaseRow.getString("ends_on"),style=MaterialTheme.typography.bodyMedium)
  }}}
  if(focusedInventory&&leases.isEmpty()&&units.isNotEmpty()){
   val empty=when(locale){"en"->"No lease recorded";"ar"->"لا توجد عقود";"ff-CM"->"Alaa konngi";else->"Aucun bail enregistré"}
   LivingRecord(Modifier.testTag("owner-lease-empty")){
    Text(empty,style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
   }
  }
 }
 @Composable fun workspaceTab2(){
  val copy=when(locale){
   "en"->listOf("Add a rent instalment","Select a lease","Monthly schedule","Opening arrears","Existing instalments")
   "ar"->listOf("إضافة استحقاق","اختيار العقد","الجدول الشهري","متأخرات سابقة","الاستحقاقات المسجلة")
   "ff-CM"->listOf("Ɓeydu ñalngu","Suɓo konngol","Dogol lewru","Njoɓdi ɓooyɗi","Ñalɗi danndaɗi")
   else->listOf("Ajouter une échéance","Choisir un bail","Échéancier mensuel","Reprise d’arriérés","Échéances enregistrées")
  }
  val leases=rows("leases")
  var scheduleOpen by remember{mutableStateOf(false)}
  var arrearsOpen by remember{mutableStateOf(false)}
  val canUseLease=!busy&&leases.any{it.getString("id")==lease}&&date.isNotEmpty()
  LivingRecord(Modifier.testTag("owner-due-form")){
   Text(copy[0],style=MaterialTheme.typography.titleMedium)
   compactChoice(copy[1],"owner-due-lease",leases,lease,{it.getString("starts_on")+" · "+loyableHomeMoney(it.getLong("monthly_rent"),locale)}){lease=it}
   field(16,date){date=it}
   Button(enabled=canUseLease,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp),
    onClick={run("create_due",JSONObject().put("lease_id",lease).put("due_on",date))}){Text(t[17])}
  }
  TextButton(onClick={scheduleOpen=!scheduleOpen},modifier=Modifier.heightIn(min=48.dp).testTag("owner-due-schedule-toggle")){Text(copy[2])}
  androidx.compose.animation.AnimatedVisibility(scheduleOpen){
   LivingRecord(Modifier.testTag("owner-due-schedule")){
    OutlinedTextField(through,{through=it},modifier=Modifier.fillMaxWidth().testTag("property-schedule-through"),label={Text(if(locale=="en")"Schedule through" else if(locale=="ff-CM")"Timmirde" else "Fin de l’échéancier")},enabled=!busy)
    OutlinedTextField(day,{day=it},modifier=Modifier.fillMaxWidth().testTag("property-schedule-day"),
     label={Text(if(locale=="en")"Monthly due day" else if(locale=="ff-CM")"Ñalngu lewru" else "Jour mensuel d’échéance")},
     enabled=!busy,singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
    Button(enabled=canUseLease&&through>=date&&(day.toIntOrNull()?:0) in 1..31,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp),
     onClick={run("generate_schedule",JSONObject().put("lease_id",lease).put("from",date).put("through",through).put("day",day.toInt()))}){
     Text(if(locale=="en")"Generate schedule" else if(locale=="ff-CM")"Sos ñalɗi" else "Générer l’échéancier")
    }
   }
  }
  TextButton(onClick={arrearsOpen=!arrearsOpen},modifier=Modifier.heightIn(min=48.dp).testTag("owner-due-arrears-toggle")){Text(copy[3])}
  androidx.compose.animation.AnimatedVisibility(arrearsOpen){
   LivingRecord{
    OutlinedTextField(historicAmount,{historicAmount=it},label={Text(if(locale=="en")"Amount" else "Montant")},enabled=!busy,singleLine=true,
     keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),modifier=Modifier.fillMaxWidth())
    OutlinedTextField(evidence,{evidence=it.take(500)},label={Text(if(locale=="en")"Evidence note" else "Justificatif / référence")},enabled=!busy,modifier=Modifier.fillMaxWidth())
    Button(enabled=canUseLease&&money(historicAmount)&&evidence.trim().length>=10,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp),
     onClick={run("import_arrears",JSONObject().put("lease_id",lease).put("due_on",date).put("amount",historicAmount.toLong()).put("evidence_note",evidence.trim()))}){
     Text(if(locale=="en")"Import arrears" else "Reprendre les arriérés")
    }
   }
  }
  val dues=rows("dues")
  if(dues.isNotEmpty())LivingSectionTitle(copy[4],compact=true)
  dues.forEach{dueRow->LivingRecord{Text(dueRow.getString("due_on")+" — "+t[25]+" : "+dueRow.getLong("balance")+" FCFA",style=MaterialTheme.typography.bodyLarge)}}
  rows("arrears").forEach{Text((if(locale=="en")"Overdue: " else "Arriérés : ")+it.getLong("outstanding")+" FCFA")}
 }
 @Composable fun workspaceTab3(){
  val openDues=rows("dues").filter{it.getLong("balance")>0}.sortedBy{it.getString("due_on")}
  val leasesById=rows("leases").associateBy{it.getString("id")}
  val unitsById=rows("units").associateBy{it.getString("id")}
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
   val balanceTitle=when(locale){"en"->"Outstanding";"ar"->"المبلغ المتبقي";"ff-CM"->"Ko heddii";else->"Reste à encaisser"}
   fun unitFor(row:JSONObject):String?=leasesById[row.optString("lease_id")]?.optString("unit_id")
    ?.let{unitsById[it]?.optString("label")}?.takeIf{it.isNotBlank()}
   fun dueLabel(row:JSONObject)=listOfNotNull(unitFor(row),row.getString("due_on"),loyableHomeMoney(row.getLong("balance"),locale)).joinToString(" · ")
   LivingRecord(Modifier.testTag("owner-collection-form")){
    Text(when(locale){"en"->"New payment";"ar"->"دفعة جديدة";"ff-CM"->"Njoɓdi heseri";else->"Nouvel encaissement"},style=MaterialTheme.typography.titleMedium)
    Box(Modifier.fillMaxWidth()){
     OutlinedButton(enabled=!busy,onClick={showDues=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collection-due")){
      Text(selectedDue?.let{listOfNotNull(unitFor(it),it.getString("due_on")).joinToString(" · ")}?:captions[0])
     }
     DropdownMenu(expanded=showDues,onDismissRequest={showDues=false},modifier=Modifier.heightIn(max=320.dp)){
      openDues.forEach{row->
       val id=row.getString("id")
       DropdownMenuItem(text={Text(dueLabel(row))},enabled=!busy,onClick={if(due!=id)confirm=false;due=id;showDues=false},
        modifier=Modifier.testTag("property-choice-"+id))
      }
     }
    }
    selectedDue?.let{instalment->
     Surface(Modifier.fillMaxWidth().testTag("owner-collection-balance"),shape=MaterialTheme.shapes.medium,
      color=MaterialTheme.colorScheme.tertiaryContainer,contentColor=MaterialTheme.colorScheme.onTertiaryContainer){
      Column(Modifier.padding(horizontal=12.dp,vertical=8.dp)){
       Text(balanceTitle,style=MaterialTheme.typography.labelMedium)
       Text(loyableHomeMoney(instalment.getLong("balance"),locale),style=MaterialTheme.typography.titleLarge.copy(fontFeatureSettings="tnum"))
      }
     }
    }
    @Composable fun collectionAmount(modifier:Modifier){
     OutlinedTextField(amount,{amount=it;confirm=false},label={Text(t[19])},enabled=!busy,singleLine=true,
      keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),
      modifier=modifier.testTag("property-field-19").livingFocusTarget(setOf("receipt"),focusRequest))
    }
    @Composable fun collectionMethod(modifier:Modifier,compact:Boolean){
     Box(modifier){
      OutlinedButton(enabled=!busy,onClick={showMethods=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collection-method"),
       contentPadding=PaddingValues(horizontal=12.dp,vertical=8.dp)){
       val label=methods.firstOrNull{it.first==channel}?.second?:captions[2]
       if(compact)Column(horizontalAlignment=Alignment.CenterHorizontally){
        Text(captions[1],style=MaterialTheme.typography.labelSmall);Text(label)
       }else Text(captions[1]+" : "+label)
      }
      DropdownMenu(expanded=showMethods,onDismissRequest={showMethods=false}){
       methods.forEach{(id,name)->DropdownMenuItem(text={Text(name)},enabled=!busy,
        onClick={if(channel!=id)confirm=false;channel=id;showMethods=false})}
      }
     }
    }
    BoxWithConstraints(Modifier.fillMaxWidth()){
     if(maxWidth>=300.dp&&LocalDensity.current.fontScale<=1.15f){
      Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp),verticalAlignment=Alignment.CenterVertically){
       collectionAmount(Modifier.weight(1f))
       collectionMethod(Modifier.weight(1f),true)
      }
     }else Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
      collectionAmount(Modifier.fillMaxWidth())
      collectionMethod(Modifier.fillMaxWidth(),false)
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
  LivingSectionTitle(captions[4],compact=true)
  if(payments.isEmpty()&&receipts.isEmpty()){
   val historyEmpty=when(locale){"en"->"No payments recorded yet";"ar"->"لم تُسجّل أي مدفوعات بعد";"ff-CM"->"Alaa njoɓdi danndaandi";else->"Aucun encaissement enregistré"}
   Text(historyEmpty,modifier=Modifier.testTag("owner-collection-history-empty"),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
  }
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
 val connectedInventory=!showOverview&&0 in availableTabs
 if(!connectedInventory)LivingSectionTitle(t[0])
 if(data!=null&&connectedInventory&&tab==0)workspaceCreate()
 if(connectedInventory){
  Row(Modifier.fillMaxWidth().testTag("living-property-destinations"),verticalAlignment=Alignment.CenterVertically){
   if(data!=null){
    val shortTenant=when(locale){"en"->"Tenants";"ar"->"المستأجرون";"ff-CM"->"Hoɗɓe";else->"Locataires"}
    TabRow(selectedTabIndex=availableTabs.indexOf(tab).coerceAtLeast(0),modifier=Modifier.weight(1f)){
     availableTabs.forEach{i->
      Tab(selected=tab==i,onClick={if(tab!=i)leaseInspectionUnit="";tab=i;message=""},enabled=!busy,
       modifier=Modifier.heightIn(min=48.dp).testTag("property-workspace-tab-"+i),
       text={Text(if(i==4)shortTenant else t[i+2])})
     }
    }
   }else Spacer(Modifier.weight(1f))
   IconButton(onClick={run("list")},enabled=!busy,
    modifier=Modifier.size(48.dp).testTag("property-list-refresh").semantics{contentDescription=t[1]}){
    Text("↻",style=MaterialTheme.typography.titleLarge)
   }
  }
 }else Button(enabled=!busy,onClick={run("list")},modifier=Modifier.testTag(if(0 in availableTabs)"property-list-refresh" else "finance-list-refresh")){Text(t[1])}
 if(busy&&data==null)LivingListSkeleton()
 if(data!=null){
  if(0 in availableTabs)Spacer(Modifier.height(1.dp).testTag("property-snapshot-ready"))
  if(!connectedInventory)LivingDestinationGrid(availableTabs,modifier=Modifier.testTag("living-property-destinations")){ i,tile ->
   LivingChoice(if(i==4)tenantCopy[0] else t[i+2],tab==i,!busy,{tab=i;message=""},tile.testTag("property-workspace-tab-"+i))
  }
  when(tab){
   0->{if(!connectedInventory)workspaceCreate();workspaceTab0()}
   1->workspaceTab1()
   2->workspaceTab2()
   3->workspaceTab3()
   4->workspaceTab4()
  }
 }
 if(showFinance)data?.let{PropertyFinance(api,s,it,locale,busy,focusRequest=focusRequest){op,payload->run(op,payload)}}
 if(message.isNotEmpty()){
  val failed=message==t[24]
  Surface(Modifier.fillMaxWidth().testTag(if(failed)"owner-property-request-error" else "owner-property-request-result"),
   shape=MaterialTheme.shapes.medium,color=if(failed)MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.surfaceContainerLow,
   contentColor=if(failed)MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onSurface){
   Text(message,Modifier.padding(horizontal=12.dp,vertical=8.dp),style=MaterialTheme.typography.bodyMedium)
  }
 }
 Spacer(Modifier.height(12.dp))
}
