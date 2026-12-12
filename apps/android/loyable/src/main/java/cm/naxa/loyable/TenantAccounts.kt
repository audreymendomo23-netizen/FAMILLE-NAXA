package cm.naxa.loyable
import android.graphics.Bitmap
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.coroutines.*
import org.json.JSONObject
internal object TenantEntry{
 const val LINK="https://loyable.naxa.cm/locataire"
 fun isUniversal(value:String)=value==LINK
 private val code=Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
 fun landlordCode(value:String):String?=value.removePrefix(LINK+"?b=").takeIf{value.startsWith(LINK+"?b=")&&code.matches(it)}
 fun isEntry(value:String)=isUniversal(value)||landlordCode(value)!=null
 fun landlordLink(value:String):String{require(code.matches(value));return LINK+"?b="+value}
 fun matrix(value:String=LINK):com.google.zxing.common.BitMatrix{require(isEntry(value));return QRCodeWriter().encode(value,BarcodeFormat.QR_CODE,256,256)}
 fun universalBitmap():Bitmap{val m=matrix();return Bitmap.createBitmap(IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])android.graphics.Color.BLACK else android.graphics.Color.WHITE},m.width,m.height,Bitmap.Config.ARGB_8888)}
}
private val tenantCopy=mapOf("fr" to listOf("Accès locataires","Nom du locataire","Site autorisé","Créer un compte personnel","Rattacher un locataire existant","Identifiant LOYABLE du locataire","Envoyer une invitation","Afficher les rattachements","Terminer le rattachement","Confirmer la fin du rattachement ?","QR universel LOYABLE Locataire","Partager le lien universel","Identifiant et mot de passe temporaire","Remettre uniquement au locataire vérifié.","Masquer définitivement","Demande non aboutie","Mes rattachements","Accepter","Refuser","En attente","Actif","Refusé","Terminé","Invitation enregistrée","Aucun rattachement"),
"en" to listOf("Tenant access","Tenant name","Authorized site","Create personal account","Link an existing tenant","Tenant LOYABLE ID","Send invitation","Show memberships","End membership","Confirm ending this membership?","Universal LOYABLE Tenant QR","Share universal link","ID and temporary password","Hand only to the verified tenant.","Hide permanently","Request unsuccessful","My memberships","Accept","Decline","Pending","Active","Declined","Ended","Invitation registered","No memberships"),
"ff-CM" to listOf("Naatugol jooɗiiɓe","Innde jooɗiiɗo","Nokkuure yamiraande","Sos konte keeriiɗe","Jokkondir jooɗiiɗo","Innol LOYABLE","Neldu noddaango","Hollu jokke","Haaytu jokkol","Tabbitin haaytingol?","QR LOYABLE jooɗiiɓe","Lollin jokkol","Innol e finnde arande","Hokku jooɗiiɗo ƴeewtaaɗo tan.","Suuɗu haa abada","Gollal ngal timmaaki","Jokke am","Jaɓu","Sala","Ena sabbii","Huuwata","Salaama","Timmii","Noddaango neldaama","Alaa jokkol"))
@Composable internal fun TenantAccounts(api:LoyableAuth,s:NativeSession,locale:String,active:Boolean=true){TenantMembershipPanel(api,s,locale,true,active=active)}
@Composable internal fun TenantMemberships(api:LoyableAuth,s:NativeSession,locale:String,focus:String?=null,onClear:()->Unit={}){TenantMembershipPanel(api,s,locale,false,focus,onClear)}
@Composable private fun TenantMembershipPanel(api:LoyableAuth,s:NativeSession,locale:String,owner:Boolean,focus:String?=null,onClear:()->Unit={},active:Boolean=true){
 val t=tenantCopy.getValue(locale);val scope=rememberCoroutineScope();val context=LocalContext.current;val window=(context as? android.app.Activity)?.window
 var name by remember{mutableStateOf("")};var identifier by remember{mutableStateOf("")};var site by remember{mutableStateOf("")};var rows by remember{mutableStateOf<org.json.JSONArray?>(null)}
 var secret by remember{mutableStateOf<JSONObject?>(null)};var ending by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 DisposableEffect(secret!=null){val flag=android.view.WindowManager.LayoutParams.FLAG_SECURE;val main=android.os.Handler(android.os.Looper.getMainLooper());var already=false;val protect=secret!=null;val apply=Runnable{already=(window?.attributes?.flags?.and(flag)?:0)!=0;if(protect)window?.addFlags(flag)};if(android.os.Looper.myLooper()==android.os.Looper.getMainLooper())apply.run() else main.post(apply);onDispose{val restore=Runnable{if(protect&&!already)window?.clearFlags(flag)};if(android.os.Looper.myLooper()==android.os.Looper.getMainLooper())restore.run() else main.post(restore)}}
 LaunchedEffect(secret){if(secret!=null){delay(60_000);withContext(Dispatchers.Main.immediate){secret=null}}}
 fun run(action:String,body:JSONObject=JSONObject(),selected:String?=focus){if(busy)return;busy=true;msg="";scope.launch(Dispatchers.Main.immediate){try{val input=if(action=="tenant_memberships"&&selected!=null)body.put("landlord_code",selected)else body;val r=if(action=="tenant_list"||action=="tenant_memberships")livingReadWithRetry{api.tenantAction(s,action,input)} else withContext(Dispatchers.IO){api.tenantAction(s,action,input)};when(action){"tenant_list","tenant_memberships"->rows=r.getJSONArray("memberships");"tenant_create"->{secret=r;name="";rows=null};else->{if(action=="tenant_invite"){identifier="";msg=t[23]};ending="";rows=livingReadWithRetry{api.tenantAction(s,if(owner)"tenant_list" else "tenant_memberships",JSONObject().apply{if(!owner&&selected!=null)put("landlord_code",selected)}).getJSONArray("memberships")}}}}catch(e:CancellationException){throw e}catch(e:Exception){msg=t[15]}finally{busy=false}}}
 LaunchedEffect(owner,focus,s.org,s.member,s.device,s.access,active){if(active){if(owner){if(rows==null&&secret==null)run("tenant_list")}else run("tenant_memberships")}}
 LivingSectionTitle(if(owner)t[0] else t[16])
 if(!owner&&focus!=null){Text(if(locale=="en")"Landlord workspace" else if(locale=="ff-CM")"Nokkuure joom suudu" else "Espace de ce bailleur");Button(enabled=!busy,onClick={onClear();run("tenant_memberships",selected=null)}){Text(if(locale=="en")"Show all memberships" else if(locale=="ff-CM")"Hollu jokke fof" else "Voir tous mes rattachements")}}
 if(owner){
  LandlordQrPanel(api,s,locale)
  val bitmap=remember{TenantEntry.universalBitmap()};val image=remember(bitmap){bitmap.asImageBitmap()}
  var exportBusy by remember{mutableStateOf(false)};var exportStatus by remember{mutableStateOf("")}
  val exportLabels=when(locale){"en"->listOf("Download tenant QR (PNG)","Download tenant QR (PDF)","QR saved","Download unsuccessful");"ff-CM"->listOf("Aawto QR (PNG)","Aawto QR (PDF)","QR danndaama",t[15]);else->listOf("Télécharger le QR locataire (PNG)","Télécharger le QR locataire (PDF)","QR enregistré","Téléchargement non abouti")}
  fun saveQr(uri:android.net.Uri?,pdf:Boolean){
   if(uri==null){exportBusy=false;return}
   scope.launch(Dispatchers.Main.immediate){try{withContext(Dispatchers.IO){requireNotNull(context.contentResolver.openOutputStream(uri,"wt")).use{if(pdf)LandlordSticker.pdf(bitmap,it)else LandlordSticker.png(bitmap,it)}};exportStatus=exportLabels[2]}catch(e:CancellationException){throw e}catch(e:Exception){exportStatus=exportLabels[3]}finally{exportBusy=false}}
  }
  val png=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")){saveQr(it,false)}
  val pdf=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){saveQr(it,true)}
  fun downloadQr(asPdf:Boolean){if(exportBusy)return;exportBusy=true;exportStatus="";try{if(asPdf)pdf.launch("LOYABLE-QR-locataire.pdf")else png.launch("LOYABLE-QR-locataire.png")}catch(e:Exception){exportBusy=false;exportStatus=exportLabels[3]}}
  Text(t[10]);Image(image,t[10],Modifier.size(240.dp).testTag("tenant-qr"));Text(TenantEntry.LINK,Modifier.testTag("tenant-link"))
  Button(enabled=!exportBusy,modifier=Modifier.testTag("tenant-qr-png"),onClick={downloadQr(false)}){Text(exportLabels[0])}
  Button(enabled=!exportBusy,modifier=Modifier.testTag("tenant-qr-pdf"),onClick={downloadQr(true)}){Text(exportLabels[1])}
  if(exportStatus.isNotBlank())Text(exportStatus)
  Button(onClick={context.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT,TenantEntry.LINK),t[11]))}){Text(t[11])}
 }
 val access=secret
 if(access!=null){Text(t[12]);Text(t[13]);Text(access.getString("login_id"),Modifier.testTag("tenant-login"));Text(access.getString("temporary_password"),Modifier.testTag("tenant-password"));Button(onClick={secret=null}){Text(t[14])}}
 else{
  if(owner){
   Text(t[2]);s.sites.forEach{p->LivingChoice(p.name,site==p.id,!busy,{site=p.id},Modifier.fillMaxWidth().testTag("tenant-site-"+p.id))}
   OutlinedTextField(name,{name=it.take(120)},label={Text(t[1])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("tenant-name"))
   Button(enabled=!busy&&name.isNotBlank()&&site.isNotBlank(),onClick={run("tenant_create",JSONObject().put("display_name",name).put("site_id",site))}){Text(t[3])}
   Text(t[4]);OutlinedTextField(identifier,{identifier=it.uppercase().take(15)},label={Text(t[5])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("tenant-identifier"))
   Button(enabled=!busy&&identifier.matches(Regex("LY-[A-Z0-9]{4,12}"))&&site.isNotBlank(),onClick={run("tenant_invite",JSONObject().put("identifier",identifier).put("site_id",site))}){Text(t[6])}
  }
  Button(enabled=!busy,modifier=Modifier.testTag("tenant-membership-refresh"),onClick={run(if(owner)"tenant_list" else "tenant_memberships")}){Text(t[7])}
  if(rows?.length()==0)Text(t[24])
  rows?.let{r->for(i in 0 until r.length()){val row=r.getJSONObject(i);val id=row.getString("id");val state=row.getString("state");val stateLabel=when(state){"pending"->t[19];"active"->t[20];"declined"->t[21];else->t[22]};LivingRecord{Text((if(owner)row.getString("login_id")+(if(row.isNull("display_name"))"" else " — "+row.getString("display_name")) else row.getString("landlord_name"))+" — "+row.getString("site_name")+" — "+stateLabel,style=MaterialTheme.typography.titleMedium)
   if(!owner&&state=="pending"){Button(enabled=!busy,onClick={run("tenant_membership_accept",JSONObject().put("membership_id",id))}){Text(t[17])};Button(enabled=!busy,onClick={run("tenant_membership_decline",JSONObject().put("membership_id",id))}){Text(t[18])}}
   if((state=="active"||owner&&state=="pending")&&ending!=id)Button(enabled=!busy,modifier=Modifier.testTag("tenant-membership-end-"+id),onClick={ending=id}){Text(t[8])}
   if(ending==id){Text(t[9],Modifier.testTag("tenant-membership-end-question-"+id));Button(enabled=!busy,modifier=Modifier.testTag("tenant-membership-end-confirm-"+id),onClick={run("tenant_membership_end",JSONObject().put("membership_id",id))}){Text(t[8])};TextButton(enabled=!busy,modifier=Modifier.testTag("tenant-membership-end-cancel-"+id),onClick={ending=""}){Text("×")}}
  }}}
 }
 if(msg.isNotEmpty())Text(msg)
}
