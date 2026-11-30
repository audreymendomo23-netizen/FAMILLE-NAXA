package cm.naxa.naxaservices

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.ContextWrapper
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleEventObserver
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.SurfaceTexture
import android.hardware.camera2.*
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Handler
import android.os.SystemClock
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import android.os.Looper
import android.view.Surface
import android.view.TextureView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import android.graphics.BitmapFactory
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import cm.naxa.naxaservices.auth.AuthSession
import cm.naxa.naxaservices.auth.AuthApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import cm.naxa.naxaservices.data.NaxaServicesLocalRepository
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeout
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.time.Instant
import java.util.UUID
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

private data class AttendanceRule(val revision:Long=0,val gps:Boolean=false,val selfie:Boolean=false,val postRequired:Boolean=false)
private data class ScopedAttendanceRule(val event:String,val kind:String,val key:String,val gps:Boolean,val selfie:Boolean)
private data class CapturedSelfie(val bytes:ByteArray,val at:Long,val elapsed:Long)
private fun attendanceLifecycle(context:Context):LifecycleOwner? {
 var current:Context?=context
 repeat(12){val value=current?:return null;if(value is LifecycleOwner)return value;current=(value as? ContextWrapper)?.baseContext?.takeUnless{it===value}}
 return null
}
private val attendanceActions=listOf("staff_clock_in","staff_break_start","staff_break_end","staff_clock_out")
@SuppressLint("MissingPermission")
private suspend fun freshAttendanceLocation(context:Context):Location=withTimeout(25000){
 suspendCancellableCoroutine{continuation->
  val manager=context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
  val listener=object:LocationListener{
   override fun onLocationChanged(location:Location){
    if(location.hasAccuracy()&&location.accuracy>0&&location.accuracy<=500&&!location.isFromMockProvider&&kotlin.math.abs(System.currentTimeMillis()-location.time)<=120000){
     manager.removeUpdates(this);if(continuation.isActive)continuation.resume(location)
    }
   }
   override fun onProviderEnabled(provider:String){}
   override fun onProviderDisabled(provider:String){manager.removeUpdates(this);if(continuation.isActive)continuation.resumeWithException(IllegalStateException("GPS unavailable"))}
   @Deprecated("Deprecated in Java") override fun onStatusChanged(provider:String?,status:Int,extras:android.os.Bundle?){}
  }
  continuation.invokeOnCancellation{manager.removeUpdates(listener)}
  try{manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,0L,0f,listener,Looper.getMainLooper())}catch(e:Exception){if(continuation.isActive)continuation.resumeWithException(e)}
 }
}
@SuppressLint("MissingPermission")
@Composable
private fun FrontCameraProof(onCapture:(CapturedSelfie)->Unit,onError:()->Unit,onCancel:()->Unit){
 val context=LocalContext.current
 val latestError by rememberUpdatedState(onError)
 val latestCapture by rememberUpdatedState(onCapture)
 val view=remember(context){TextureView(context)}
 var frame by remember{mutableStateOf(false)}
 DisposableEffect(view){
  var disposed=false
  var device:CameraDevice?=null
  var captureSession:CameraCaptureSession?=null
  var surface:Surface?=null
  val handler=Handler(Looper.getMainLooper())
  fun close(){captureSession?.close();captureSession=null;device?.close();device=null;surface?.release();surface=null}
  fun fail(){close();if(!disposed)latestError()}
  fun start(texture:SurfaceTexture){
   try{
    val manager=context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
    val id=manager.cameraIdList.firstOrNull{manager.getCameraCharacteristics(it).get(CameraCharacteristics.LENS_FACING)==CameraCharacteristics.LENS_FACING_FRONT}?:throw IllegalStateException("No front camera")
    val sizes=manager.getCameraCharacteristics(id).get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)?.getOutputSizes(SurfaceTexture::class.java).orEmpty()
    val size=sizes.filter{it.width<=1280&&it.height<=1280}.maxByOrNull{it.width*it.height}?:sizes.minByOrNull{it.width*it.height}?:throw IllegalStateException("No preview")
    texture.setDefaultBufferSize(size.width,size.height);val output=Surface(texture);surface=output
    manager.openCamera(id,object:CameraDevice.StateCallback(){
     override fun onOpened(camera:CameraDevice){
      if(disposed){camera.close();return};device=camera
      try{camera.createCaptureSession(listOf(output),object:CameraCaptureSession.StateCallback(){
       override fun onConfigured(s:CameraCaptureSession){
        if(disposed){s.close();return};captureSession=s
        try{val req=camera.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);req.addTarget(output);s.setRepeatingRequest(req.build(),null,handler)}catch(_:Exception){fail()}
       }
       override fun onConfigureFailed(s:CameraCaptureSession){s.close();fail()}
      },handler)}catch(_:Exception){fail()}
     }
     override fun onDisconnected(camera:CameraDevice){camera.close();fail()}
     override fun onError(camera:CameraDevice,error:Int){camera.close();fail()}
    },handler)
   }catch(_:Exception){fail()}
  }
  view.surfaceTextureListener=object:TextureView.SurfaceTextureListener{
   override fun onSurfaceTextureAvailable(s:SurfaceTexture,width:Int,height:Int){start(s)}
   override fun onSurfaceTextureSizeChanged(s:SurfaceTexture,width:Int,height:Int){}
   override fun onSurfaceTextureDestroyed(s:SurfaceTexture):Boolean{close();return true}
   override fun onSurfaceTextureUpdated(s:SurfaceTexture){if(!disposed&&device!=null)frame=true}
  }
  if(view.isAvailable)view.surfaceTexture?.let{start(it)}
  onDispose{disposed=true;view.surfaceTextureListener=null;close()}
 }
 AndroidView(factory={view},modifier=Modifier.fillMaxWidth().height(240.dp))
 Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
  Button(enabled=frame,onClick={
   try{
    val bitmap=view.getBitmap(720,720)?:throw IllegalStateException()
    val bytes=ByteArrayOutputStream().use{out->val ok=bitmap.compress(Bitmap.CompressFormat.JPEG,80,out);bitmap.recycle();require(ok);out.toByteArray()}
    require(bytes.isNotEmpty()&&bytes.size<=2097152);latestCapture(CapturedSelfie(bytes,System.currentTimeMillis(),SystemClock.elapsedRealtime()))
   }catch(_:Exception){latestError()}
  }){Text("Selfie")}
  TextButton(onClick=onCancel){Text("×")}
 }
}
@Composable
internal fun AttendanceEvidenceCard(repository:NaxaServicesLocalRepository,session:AuthSession,siteId:String,workstationId:String?=null){
 if(!BuildConfig.ATTENDANCE_ENABLED||!rosterAvailable(session.account.businessMode)||siteId.isBlank()||session.requirePasswordChange)return
 key(session.account.organizationId,session.account.memberId,session.deviceId,siteId,workstationId){
  val context=LocalContext.current;val scope=rememberCoroutineScope();val latest by rememberUpdatedState(session)
  val lifecycleOwner=remember(context){attendanceLifecycle(context)}
  var foreground by remember(lifecycleOwner){mutableStateOf(lifecycleOwner?.lifecycle?.currentState?.isAtLeast(Lifecycle.State.STARTED)==true)}
  var gpsJob by remember{mutableStateOf<Job?>(null)};var captureEpoch by remember{mutableIntStateOf(0)}
  fun tr(fr:String,en:String,ff:String)=when(session.account.defaultLocale){"en"->en;"ff-CM"->ff;else->fr}
  val labels=mapOf("staff_clock_in" to tr("Prise de service","Start shift","Fuɗɗo golle"),"staff_break_start" to tr("Début de pause","Start break","Fuɗɗo fowtude"),"staff_break_end" to tr("Fin de pause","End break","Timmin fowtude"),"staff_clock_out" to tr("Fin de service","End shift","Timmin golle"))
  val manager=session.account.roleCode in listOf("promoter","network_manager","site_manager")
  var rules by remember{mutableStateOf<Map<String,AttendanceRule>>(emptyMap())}
  var effectiveRules by remember{mutableStateOf<Map<String,AttendanceRule>>(emptyMap())}
  var scopedRules by remember{mutableStateOf<List<ScopedAttendanceRule>>(emptyList())}
  var scopeKind by remember{mutableStateOf("site")};var scopeKey by remember{mutableStateOf("")};var scopeMenu by remember{mutableStateOf(false)};var keyMenu by remember{mutableStateOf(false)}
  var availablePosts by remember{mutableStateOf<List<Pair<String,String>>>(emptyList())}
  var loaded by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)};var queued by remember{mutableStateOf(false)}
  var selected by remember{mutableStateOf("staff_clock_in")};var reload by remember{mutableIntStateOf(0)}
  val journal=remember(context,session.account.organizationId,session.account.memberId,session.deviceId,siteId,workstationId){AttendanceProofJournal(context,session.account.organizationId,session.account.memberId,session.deviceId,siteId,workstationId)}
  var pending by remember{mutableStateOf<JSONObject?>(null)};var journalReady by remember{mutableStateOf(false)};var discard by remember{mutableStateOf(false)}
  var submittedLocal by remember{mutableStateOf(false)};var confirmed by remember{mutableStateOf(false)};var terminalRejection by remember{mutableStateOf(false)}
  val authApi=remember(context){AuthApi(context)}
  LaunchedEffect(journal){
   try{
    val value=withContext(Dispatchers.IO){journal.read()}
    if(value!=null){
     val row=repository.dao.findOwnedAttendanceEvent(session.account.organizationId,session.account.memberId,session.deviceId,value.getString("id"),value.getString("event")+".recorded")
     val local=repository.dao.findManagementRecord(session.account.organizationId,siteId,value.getString("id"))
     submittedLocal=row!=null||local!=null
     terminalRejection=row?.state=="rejected"||row?.state=="conflict"
    }
    pending=value;journalReady=true
   }catch(c:CancellationException){throw c}catch(_:Exception){error=true}
  }
  var location by remember{mutableStateOf<Location?>(null)};var selfie by remember{mutableStateOf<CapturedSelfie?>(null)};var camera by remember{mutableStateOf(false)}
  fun effectiveRule(a:String):AttendanceRule {val p=rules[a]?:AttendanceRule();return if(a=="staff_clock_in"||a=="staff_clock_out")p.copy(gps=true)else p}
  val rule=effectiveRules[selected]?:AttendanceRule()
  val missingPost=rule.postRequired&&workstationId.isNullOrBlank()
  fun configuredRule(a:String):AttendanceRule{val base=effectiveRule(a);if(scopeKind=="site")return base;val item=scopedRules.firstOrNull{it.event==a&&it.kind==scopeKind&&it.key==scopeKey};return AttendanceRule(base.revision,item?.gps?:false,item?.selfie?:false)}
  fun clear(){captureEpoch++;gpsJob?.cancel();gpsJob=null;camera=false;location=null;selfie?.bytes?.fill(0);selfie=null;queued=false}
  DisposableEffect(lifecycleOwner){
   val observer=LifecycleEventObserver{_,event->when(event){
    Lifecycle.Event.ON_STOP,Lifecycle.Event.ON_DESTROY->{foreground=false;clear();loaded=false}
    Lifecycle.Event.ON_START->{foreground=true;reload++}
    else->Unit
   }}
   lifecycleOwner?.lifecycle?.addObserver(observer)
   onDispose{lifecycleOwner?.lifecycle?.removeObserver(observer);gpsJob?.cancel();selfie?.bytes?.fill(0)}
  }
  LaunchedEffect(reload,session.accessToken,foreground){
   loaded=false
   if(!foreground)return@LaunchedEffect
   try{
    val org=UUID.fromString(latest.account.organizationId);val site=UUID.fromString(siteId)
    val array=JSONArray(StaffRosterApi.call(latest,"ns_attendance_policies?select=event_type,revision,require_gps,require_selfie&org_id=eq."+org+"&site_id=eq."+site))
    rules=(0 until array.length()).mapNotNull{array.optJSONObject(it)}.associate{it.getString("event_type") to AttendanceRule(it.getLong("revision"),it.getBoolean("require_gps"),it.getBoolean("require_selfie"))}
    val effective=JSONArray(StaffRosterApi.call(latest,"rpc/ns_attendance_effective_rules",JSONObject().put("p_org",org.toString()).put("p_site",site.toString()).put("p_post",workstationId?:JSONObject.NULL)))
    effectiveRules=(0 until effective.length()).mapNotNull{effective.optJSONObject(it)}.associate{it.getString("event_type") to AttendanceRule(it.getLong("revision"),it.getBoolean("require_gps"),it.getBoolean("require_selfie"),it.getBoolean("post_required"))}
    require(effectiveRules.keys==attendanceActions.toSet())
    if(manager){val scoped=JSONArray(StaffRosterApi.call(latest,"ns_attendance_scope_rules?select=event_type,scope_kind,scope_key,require_gps,require_selfie&org_id=eq."+org+"&site_id=eq."+site));scopedRules=(0 until scoped.length()).mapNotNull{scoped.optJSONObject(it)}.map{ScopedAttendanceRule(it.getString("event_type"),it.getString("scope_kind"),it.getString("scope_key"),it.getBoolean("require_gps"),it.getBoolean("require_selfie"))}}
    loaded=true;error=false
   }catch(c:CancellationException){throw c}catch(_:Exception){error=true;rules=emptyMap();effectiveRules=emptyMap();scopedRules=emptyList()}
  }
  fun gps(){
   if(busy||!foreground)return;busy=true;error=false;location=null
   val epoch=captureEpoch
   gpsJob=scope.launch{try{val sample=freshAttendanceLocation(context);if(foreground&&epoch==captureEpoch)location=sample}catch(c:CancellationException){throw c}catch(_:Exception){if(foreground&&epoch==captureEpoch)error=true}finally{busy=false}}
  }
  suspend fun lookupReceipt(value:JSONObject):String?{
   val current=latest
   val row=repository.dao.findOwnedAttendanceEvent(current.account.organizationId,current.account.memberId,current.deviceId,value.getString("id"),value.getString("event")+".recorded")
   val state=row?.state
   submittedLocal=row!=null||repository.dao.findManagementRecord(current.account.organizationId,siteId,value.getString("id"))!=null
   terminalRejection=state=="rejected"||state=="conflict"
   if(state=="synced"){
    withContext(Dispatchers.IO){journal.remove(value.getString("id"))}
    pending=null;clear();confirmed=true;submittedLocal=false;terminalRejection=false
   }
   return state
  }
  suspend fun submitPending(value:JSONObject){
   val current=latest;val id=value.getString("id");val event=value.getString("event");val now=value.getLong("occurred_ms")
   val existing=repository.dao.findManagementRecord(current.account.organizationId,siteId,id)
   if(existing!=null){require(existing.actorMemberId==current.account.memberId&&existing.recordType==event&&existing.createdAtMillis==now&&existing.workstationId==workstationId)}
   else{
    require(journal.replayable(value))
    val selfieBytes=if(value.isNull("jpeg"))null else Base64.decode(value.getString("jpeg"),Base64.NO_WRAP)
    if(selfieBytes!=null){try{
     try{StaffRosterApi.uploadAttendanceSelfie(current,siteId,id,selfieBytes)}catch(c:CancellationException){throw c}catch(failure:Exception){
      val path=listOf(current.account.organizationId,siteId,current.account.memberId,id).joinToString("/")+".jpg"
      val previous=StaffRosterApi.readAttendanceSelfie(current,siteId,id,path)
      try{require(previous.contentEquals(selfieBytes))}finally{previous.fill(0)}
     }
    }finally{selfieBytes.fill(0)}}
    val staged=JSONObject(StaffRosterApi.call(current,"rpc/ns_stage_attendance_proof",value.getJSONObject("stage")))
    require(staged.optBoolean("staged")&&staged.optString("proof_ref")==id)
    repository.recordStaffTimeEvent(current.account.organizationId,siteId,event,current.account.displayName,current.account.memberId,workstationId,current.account.memberId,id,now,id)
   }
   clear();queued=true
   val state=lookupReceipt(value)
   if(state=="synced"||terminalRejection)return
   require(state!=null){"ATTENDANCE_OUTBOX_OWNER_UNCONFIRMED"}
   // Do not discard the original proof when merely staged or enqueued.
   // The journal is removed only after the canonical mutation receipt is durable.
   if(journal.replayable(value)&&SupplierSyncCoordinator.isConfigured()){
    val job=currentCoroutineContext()[Job]
    SupplierSyncCoordinator.syncPending(repository,authApi,current){
     job?.isActive!=false&&latest.account.memberId==current.account.memberId&&latest.account.organizationId==current.account.organizationId&&latest.deviceId==current.deviceId
    }
    lookupReceipt(value)
   }
  }
  // Retry only the already captured immutable proof. Never reacquire GPS or change its timestamp.
  // Expired proofs remain pending for explicit review/abandonment, not accepted retroactively.
  LaunchedEffect(pending?.optString("id"),session.accessToken){
   while(true){
    kotlinx.coroutines.delay(5000)
    val value=pending?:break
    // Do not start a transmission while the user is deciding whether to discard.
    if(busy||discard)continue
    busy=true
    try{
     val state=lookupReceipt(value)
     if(state=="synced"||terminalRejection)break
     if(!journal.replayable(value))continue
     val network=context.getSystemService(Context.CONNECTIVITY_SERVICE) as android.net.ConnectivityManager
     val caps=network.getNetworkCapabilities(network.activeNetwork)
     if(caps?.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED)!=true)continue
     error=false;submitPending(value)
    }catch(c:CancellationException){throw c}catch(_:Exception){error=true}finally{busy=false}
   }
  }
  val gpsPermission=rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){granted->if(foreground&&granted[Manifest.permission.ACCESS_FINE_LOCATION]==true)gps()else if(foreground)error=true}
  val cameraPermission=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){granted->if(foreground&&granted)camera=true else if(foreground)error=true}
  Card(Modifier.fillMaxWidth()){
   Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
    Text(tr("Mon pointage probant","My attendance evidence","Seedeeji golle am"),style=MaterialTheme.typography.titleLarge)
    Text(tr("Position et caméra uniquement au pointage. Une preuve enregistrée localement reste non confirmée.","Location and camera only when clocking. A locally saved proof is not confirmed.","Nokkuure e kamera e sahaa golle tan. Seedeeji tabbitinaaka."))
    if(error)Text(tr("Pointage non confirmé. Vérifiez les autorisations et la connexion.","Attendance not confirmed. Check permissions and connection.","Golle tabbitinaaka."),color=MaterialTheme.colorScheme.error)
    if(confirmed)Text(tr("Pointage confirmé par le serveur.","Attendance confirmed by the server.","Golle tabbitinaama."))
    if(queued&&!confirmed)Text(tr("Preuve préparée : pointage en attente de confirmation serveur.","Proof staged: attendance awaiting server confirmation.","Seedeeji hebiima, tabbitinol ena fadi."))
    if(terminalRejection)Text(tr("Pointage rejeté. La preuve originale est conservée pour examen.","Attendance rejected. Original evidence retained for review.","Golle jaɓaaka. Seedeeji ena hisa."),color=MaterialTheme.colorScheme.error)
    OutlinedButton(onClick={clear();reload++},enabled=!busy){Text(tr("Actualiser les règles","Refresh rules","Hesɗitin yamirooje"))}
    pending?.let{value->
     Text(tr("Preuve locale non confirmée. Réessayez sans modifier l'heure initiale. Une preuve expirée doit être signalée au responsable.","Unconfirmed local proof. Retry without changing the original time. Report expired proof to your manager.","Seedeeji tabbitinaaka. Humpitin hooreejo so sahaa timmii."))
     OutlinedButton(enabled=!busy&&!discard&&!terminalRejection,onClick={if(busy||discard)return@OutlinedButton;busy=true;error=false;scope.launch{try{submitPending(value)}catch(c:CancellationException){throw c}catch(_:Exception){error=true}finally{busy=false}}}){Text(tr("Réessayer la transmission","Retry submission","Fuɗɗito neldugol"))}
     TextButton(enabled=!busy&&!submittedLocal,onClick={if(!busy&&!submittedLocal)discard=true}){Text(tr("Abandonner la preuve non confirmée","Discard unconfirmed proof","Accu seedeeji"))}
    }
    if(discard)AlertDialog(onDismissRequest={discard=false},title={Text(tr("Abandonner la preuve ?","Discard proof?","Accu seedeeji?"))},text={Text(tr("Cette action ne valide aucun pointage.","This does not confirm attendance.","Golle tabbitinaaka."))},confirmButton={TextButton(enabled=!busy&&!submittedLocal,onClick={if(busy||submittedLocal)return@TextButton;discard=false;val id=pending?.optString("id");if(id!=null){busy=true;scope.launch{try{
     val value=requireNotNull(pending)
     val current=latest
     require(repository.dao.findOwnedAttendanceEvent(current.account.organizationId,current.account.memberId,current.deviceId,id,value.getString("event")+".recorded")==null)
     require(repository.dao.findManagementRecord(current.account.organizationId,siteId,id)==null)
     withContext(Dispatchers.IO){journal.remove(id)};pending=null
    }catch(c:CancellationException){throw c}catch(_:Exception){error=true}finally{busy=false}}}}){Text(tr("Abandonner","Discard","Accu"))}},dismissButton={TextButton(onClick={discard=false}){Text(tr("Annuler","Cancel","Haaytu"))}})
    if(foreground&&loaded&&journalReady&&pending==null){
     if(manager){
      val roles=listOf("promoter" to tr("Promoteur","Promoter","Jom golle"),"network_manager" to tr("Responsable réseau","Network manager","Hooreejo laylaytol"),"site_manager" to tr("Responsable site","Site manager","Hooreejo nokkuure"),"workstation_manager" to tr("Responsable poste","Workstation manager","Hooreejo nokkuure golle"),"cashier" to tr("Caissier","Cashier","Jom keesu"),"receptionist" to tr("Réceptionniste","Receptionist","Jaɓɓo"),"hair_stylist" to tr("Coiffeur","Hair stylist","Gollotooɗo sukundu"),"pressing_operator" to tr("Opérateur pressing","Laundry operator","Gollotooɗo lootugol"),"stock_manager" to tr("Gestionnaire stock","Stock manager","Jom jawdi"),"accountant" to tr("Comptable","Accountant","Limtooɗo"))
      val kinds=listOf("site" to tr("Site entier","Whole site","Nokkuure fof"),"role" to tr("Rôle","Role","Golle"),"post" to tr("Poste","Workstation","Nokkuure golle"))
      Text(tr("Portée de la règle","Policy scope","Yamiroore"))
      Box {OutlinedButton(enabled=!busy,onClick={scopeMenu=true}){Text(kinds.first{it.first==scopeKind}.second)}
       DropdownMenu(expanded=scopeMenu,onDismissRequest={scopeMenu=false}){kinds.forEach{(kind,label)->DropdownMenuItem(text={Text(label)},onClick={scopeKind=kind;scopeKey="";scopeMenu=false})}}}
      if(scopeKind=="post")OutlinedButton(enabled=!busy,onClick={busy=true;error=false;scope.launch{try{
       val p=JSONArray(StaffRosterApi.call(latest,"ns_workstations?select=id,name&org_id=eq."+UUID.fromString(latest.account.organizationId)+"&site_id=eq."+UUID.fromString(siteId)+"&status=eq.active"))
       availablePosts=(0 until p.length()).mapNotNull{p.optJSONObject(it)}.map{it.getString("id") to it.getString("name")}
      }catch(c:CancellationException){throw c}catch(_:Exception){error=true;availablePosts=emptyList()}finally{busy=false}}}){Text(tr("Charger les postes","Load workstations","Hollu nokkuuji"))}
      if(scopeKind!="site"){val options=if(scopeKind=="role")roles else availablePosts
       Box {OutlinedButton(enabled=!busy&&options.isNotEmpty(),onClick={keyMenu=true}){Text(options.firstOrNull{it.first==scopeKey}?.second?:tr("Choisir","Choose","Suɓo"))}
        DropdownMenu(expanded=keyMenu,onDismissRequest={keyMenu=false}){options.forEach{(key,label)->DropdownMenuItem(text={Text(label)},onClick={scopeKey=key;keyMenu=false})}}}
       Text(tr("Les règles de rôle et de poste renforcent la règle du site.","Role and workstation rules add to the site rule.","Yamirooje ɓeydata yamiroore nokkuure."))
      }
      attendanceActions.forEach{a->
      val p=configuredRule(a)
      Text(labels.getValue(a))
      Row{Checkbox(p.gps,{v->if(!busy){busy=true;scope.launch{try{run{val data=JSONObject().put("p_org",latest.account.organizationId).put("p_site",siteId).put("p_event",a).put("p_revision",p.revision).put("p_gps",v).put("p_selfie",p.selfie);if(scopeKind=="site")StaffRosterApi.call(latest,"rpc/ns_set_attendance_policy",data)else{require(scopeKey.isNotBlank());StaffRosterApi.call(latest,"rpc/ns_set_attendance_scope_rule",data.put("p_kind",scopeKind).put("p_key",scopeKey))}};clear();reload++}catch(c:CancellationException){throw c}catch(_:Exception){error=true;loaded=false}finally{busy=false}}}},enabled=!busy&&(scopeKind=="site"||scopeKey.isNotBlank())&&(scopeKind!="site"||(a!="staff_clock_in"&&a!="staff_clock_out")));Text("GPS")
       Checkbox(p.selfie,{v->if(!busy){busy=true;scope.launch{try{run{val data=JSONObject().put("p_org",latest.account.organizationId).put("p_site",siteId).put("p_event",a).put("p_revision",p.revision).put("p_gps",p.gps).put("p_selfie",v);if(scopeKind=="site")StaffRosterApi.call(latest,"rpc/ns_set_attendance_policy",data)else{require(scopeKey.isNotBlank());StaffRosterApi.call(latest,"rpc/ns_set_attendance_scope_rule",data.put("p_kind",scopeKind).put("p_key",scopeKey))}};clear();reload++}catch(c:CancellationException){throw c}catch(_:Exception){error=true;loaded=false}finally{busy=false}}}},enabled=!busy&&(scopeKind=="site"||scopeKey.isNotBlank()));Text("Selfie")}
      }
     }
     attendanceActions.forEach{a->OutlinedButton(onClick={clear();selected=a},enabled=!busy){Text((if(selected==a)"✓ "else "")+labels.getValue(a))}}
     if(missingPost)Text(tr("Choisissez votre poste autorisé avant le pointage.","Choose your authorized workstation before clocking.","Suɓo nokkuure golle maa hade naatugol."),color=MaterialTheme.colorScheme.error)
     if(rule.gps&&!missingPost)OutlinedButton(onClick={if(ContextCompat.checkSelfPermission(context,Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED)gps()else gpsPermission.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION))},enabled=!busy){Text(if(location!=null)tr("Position obtenue","Location captured","Nokkuure heɓiima")else "GPS")}
     if(rule.selfie&&!missingPost){
      if(camera)FrontCameraProof(onCapture={if(foreground&&camera){selfie?.bytes?.fill(0);selfie=it}else it.bytes.fill(0);camera=false},onError={camera=false;if(foreground)error=true},onCancel={camera=false})
      else OutlinedButton(onClick={selfie?.bytes?.fill(0);selfie=null;if(ContextCompat.checkSelfPermission(context,Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)camera=true else cameraPermission.launch(Manifest.permission.CAMERA)},enabled=!busy){Text(if(selfie!=null)tr("Selfie pris","Selfie captured","Natal heɓiima")else tr("Caméra avant","Front camera","Kamera yeeso"))}
     }
     Button(enabled=!busy&&!missingPost&&!camera&&(!rule.gps||location!=null)&&(!rule.selfie||selfie!=null),onClick={
      busy=true;queued=false;confirmed=false;error=false
      scope.launch{
       try{
        require(foreground&&loaded&&!missingPost)
        val now=System.currentTimeMillis();val current=latest;val gps=location;val shot=selfie
        require(!rule.gps||gps!=null&&kotlin.math.abs(now-gps.time)<=120000);require(!rule.selfie||shot!=null&&kotlin.math.abs(now-shot.at)<=120000)
        val tick=SystemClock.elapsedRealtime()
        require(!rule.gps||gps!=null&&gps.elapsedRealtimeNanos>0&&tick-gps.elapsedRealtimeNanos/1_000_000 in 0..120_000)
        require(!rule.selfie||shot!=null&&tick-shot.elapsed in 0..120_000)
        val id=UUID.randomUUID().toString();val occurred=Instant.ofEpochMilli(now).toString()
        val stage=JSONObject().put("p_event_id",id).put("p_org",current.account.organizationId).put("p_site",siteId).put("p_post",workstationId?:JSONObject.NULL).put("p_event",selected).put("p_occurred",occurred).put("p_revision",rule.revision).put("p_latitude",if(rule.gps)gps?.latitude?:JSONObject.NULL else JSONObject.NULL).put("p_longitude",if(rule.gps)gps?.longitude?:JSONObject.NULL else JSONObject.NULL).put("p_accuracy",if(rule.gps)gps?.accuracy?.toDouble()?:JSONObject.NULL else JSONObject.NULL).put("p_gps_at",if(rule.gps&&gps!=null)Instant.ofEpochMilli(gps.time).toString()else JSONObject.NULL).put("p_selfie_at",if(rule.selfie&&shot!=null)Instant.ofEpochMilli(shot.at).toString()else JSONObject.NULL)
        val value=JSONObject().put("id",id).put("event",selected).put("occurred_ms",now).put("stage",stage)
            .put("jpeg",if(rule.selfie&&shot!=null)Base64.encodeToString(shot.bytes,Base64.NO_WRAP)else JSONObject.NULL)
        withContext(Dispatchers.IO){journal.save(value)}
        pending=withContext(Dispatchers.IO){journal.read()}
        clear()
        submitPending(requireNotNull(pending))
       }catch(c:CancellationException){throw c}catch(_:Exception){clear();error=true}finally{busy=false}
      }
     }){Text(tr("Confirmer mon pointage","Confirm my attendance","Tabbitin golle am"))}
    }
   }
  }
  AttendanceReviewCard(session,siteId)
 }
}

@Composable
private fun AttendanceReviewCard(session:AuthSession,siteId:String){
 val latest by rememberUpdatedState(session)
 val scope=rememberCoroutineScope();val context=LocalContext.current
 val lifecycleOwner=remember(context){attendanceLifecycle(context)}
 var foreground by remember(lifecycleOwner){mutableStateOf(lifecycleOwner?.lifecycle?.currentState?.isAtLeast(Lifecycle.State.STARTED)==true)}
 var requestJob by remember{mutableStateOf<Job?>(null)};var epoch by remember{mutableIntStateOf(0)}
 fun tr(fr:String,en:String,ff:String)=when(session.account.defaultLocale){"en"->en;"ff-CM"->ff;else->fr}
 var rows by remember{mutableStateOf<List<JSONObject>>(emptyList())}
 var shown by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)}
 var photo by remember{mutableStateOf<Bitmap?>(null)};var photoId by remember{mutableStateOf("")}
 fun clearPhoto(){photo=null;photoId=""}
 fun closeReview(){epoch++;requestJob?.cancel();requestJob=null;clearPhoto();rows=emptyList();shown=false;busy=false;error=false}
 DisposableEffect(lifecycleOwner){val observer=LifecycleEventObserver{_,event->when(event){Lifecycle.Event.ON_STOP,Lifecycle.Event.ON_DESTROY->{foreground=false;closeReview()};Lifecycle.Event.ON_START->foreground=true;else->Unit}};lifecycleOwner?.lifecycle?.addObserver(observer);onDispose{lifecycleOwner?.lifecycle?.removeObserver(observer);requestJob?.cancel();clearPhoto()}}
 LaunchedEffect(session.accessToken){closeReview()}
 fun load(){
  if(!foreground)return;val generation=++epoch;requestJob?.cancel();shown=true;busy=true;error=false;clearPhoto();rows=emptyList()
  requestJob=scope.launch{
   try{val r=JSONArray(StaffRosterApi.call(latest,"rpc/ns_attendance_review",JSONObject().put("p_org",latest.account.organizationId).put("p_site",siteId).put("p_limit",50)));if(foreground&&generation==epoch)rows=(0 until r.length()).mapNotNull{r.optJSONObject(it)}}
   catch(c:CancellationException){throw c}catch(_:Exception){if(generation==epoch)error=true}finally{if(generation==epoch)busy=false}
  }
 }
 Card(Modifier.fillMaxWidth()){
  Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(tr("Consulter les preuves","Review evidence","Ƴeewto seedeeji"),style=MaterialTheme.typography.titleMedium)
   OutlinedButton(enabled=foreground,onClick={if(shown)closeReview()else load()}){Text(if(shown)tr("Fermer","Close","Uddu")else tr("Afficher les preuves autorisées","Show authorized evidence","Hollu seedeeji"))}
   if(shown){
    TextButton(onClick={load()},enabled=!busy){Text(tr("Actualiser","Refresh","Hesɗitin"))}
    if(error)Text(tr("Preuve indisponible ou accès retiré.","Evidence unavailable or access withdrawn.","Seedee heɓotaako."),color=MaterialTheme.colorScheme.error)
    if(!busy&&!error&&rows.isEmpty())Text(tr("Aucune preuve disponible.","No evidence available.","Alaa seedee."))
    rows.forEach{r->
     HorizontalDivider();val id=r.getString("event_id")
     val label=when(r.getString("event_type")){"staff_clock_in"->tr("Prise de service","Start shift","Fuɗɗo golle");"staff_break_start"->tr("Début de pause","Start break","Fuɗɗo fowtude");"staff_break_end"->tr("Fin de pause","End break","Timmin fowtude");else->tr("Fin de service","End shift","Timmin golle")}
     Text(r.getString("member_name")+" · "+label)
     Text(runCatching{java.time.OffsetDateTime.parse(r.getString("occurred_at")).atZoneSameInstant(java.time.ZoneId.of("Africa/Douala")).toLocalDateTime().toString().replace("T"," ")}.getOrDefault("—"))
     Text("GPS: "+if(r.isNull("latitude"))tr("Non fourni","Not supplied","Alaa")else r.getDouble("latitude").toString()+", "+r.getDouble("longitude")+" (±"+r.getDouble("accuracy_m")+" m)")
     if(!r.isNull("selfie_path")){
      OutlinedButton(enabled=!busy,onClick={
       if(photoId==id)clearPhoto()else{
        if(!foreground)return@OutlinedButton
        val generation=++epoch;requestJob?.cancel();clearPhoto();busy=true;error=false
        requestJob=scope.launch{try{
         val bytes=StaffRosterApi.readAttendanceSelfie(latest,siteId,id,r.getString("selfie_path"))
         try{if(foreground&&generation==epoch&&shown){photo=BitmapFactory.decodeByteArray(bytes,0,bytes.size)?:throw IllegalStateException();photoId=id}}finally{bytes.fill(0)}
        }catch(c:CancellationException){throw c}catch(_:Exception){if(generation==epoch){error=true;rows=emptyList()}}finally{if(generation==epoch)busy=false}}
       }
      }){Text(if(photoId==id)tr("Masquer","Hide","Suuɗ")else tr("Voir le selfie","View selfie","Yi'u natal"))}
      if(photoId==id)photo?.let{Image(it.asImageBitmap(),contentDescription=tr("Selfie du pointage","Attendance selfie","Natal golle"),modifier=Modifier.height(180.dp))}
     }
    }
   }
  }
 }
}
