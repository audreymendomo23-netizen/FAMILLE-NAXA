package cm.naxa.naxaservices

// Adapter of the qualified SECURITY native media pattern. Never issue grants from Services.
import android.net.Uri
import android.widget.MediaController
import android.widget.VideoView
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.findViewTreeLifecycleOwner
import cm.naxa.naxaservices.auth.AuthSession
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.net.URI
import java.time.Instant
import java.util.UUID

internal data class NsBridgePlayback(val url:String,val expires:Long)
internal fun nsBridgeId(value:String):String=UUID.fromString(value).toString().also{require(it==value)}
internal fun nsBridgePlayback(url:String,origin:String,expires:Long,now:Long):NsBridgePlayback{
 val u=URI(url);val base=URI(origin)
 require(origin.matches(Regex("https://[A-Za-z0-9.-]+"))&&base.host!=null&&u.scheme=="https"&&u.host==base.host&&u.port==-1&&u.rawUserInfo==null&&u.rawQuery==null&&u.rawFragment==null&&u.rawPath.matches(Regex("/security/media/[A-Za-z0-9_-]{16,160}")))
 require(expires>now&&expires-now<=300000)
 return NsBridgePlayback(url,expires)
}
private data class NsBridgeTicket(val id:String,val subject:String,val status:String?)
private data class NsBridgeGrant(val id:String,val device:String,val label:String,val expires:Long)
private fun JSONObject.bridgeRows(key:String):List<JSONObject>{
 val a=getJSONArray(key);require(a.length()<=100);return (0 until a.length()).map{a.getJSONObject(it)}
}
private fun JSONObject.bridgeText(key:String):String=getString(key).also{require(it.length<=500)}
private fun JSONObject.bridgeTicket():NsBridgeTicket=NsBridgeTicket(nsBridgeId(getString("id")),bridgeText("subject"),if(isNull("status"))null else bridgeText("status"))
@Composable internal fun NativeCentralSupportBridge(session:AuthSession,siteId:String){
 if(!BuildConfig.CENTRAL_BRIDGE_ENABLED||session.requirePasswordChange||siteId !in session.account.activeSiteIds)return
 key(session.account.organizationId,session.account.memberId,session.deviceId,siteId){NativeBridgeCard(session,siteId,false)}
}
@Composable internal fun NativeSecurityBridge(session:AuthSession){
 if(!BuildConfig.CENTRAL_BRIDGE_ENABLED||session.requirePasswordChange||session.account.activeSiteIds.isEmpty())return
 key(session.account.organizationId,session.account.memberId,session.deviceId){
  var siteId by remember{mutableStateOf(session.account.activeSiteIds.first())}
  val selected=siteId.takeIf{it in session.account.activeSiteIds}?:session.account.activeSiteIds.first()
  AuthorizedSitePicker(session.account.activeSiteIds,selected,session.account.activeSites.associate{it.id to it.name}){siteId=it}
  key(selected){NativeBridgeCard(session,selected,true)}
 }
}
@Composable private fun NativeBridgeCard(session:AuthSession,siteId:String,security:Boolean){
 val actor by rememberUpdatedState(session)
 val owner=LocalView.current.findViewTreeLifecycleOwner();val scope=rememberCoroutineScope()
 var foreground by remember(owner){mutableStateOf(owner?.lifecycle?.currentState?.isAtLeast(Lifecycle.State.RESUMED)==true)}
 var running by remember{mutableStateOf<Job?>(null)};var generation by remember{mutableIntStateOf(0)}
 var busy by remember{mutableStateOf(false)};var failed by remember{mutableStateOf(false)};var unavailable by remember{mutableStateOf(false)}
 var tickets by remember{mutableStateOf<List<NsBridgeTicket>>(emptyList())}
 var devices by remember{mutableStateOf<List<String>>(emptyList())};var incidents by remember{mutableStateOf<List<String>>(emptyList())}
 var grants by remember{mutableStateOf<List<NsBridgeGrant>>(emptyList())}
 var playback by remember{mutableStateOf<NsBridgePlayback?>(null)}
 fun clear(){generation++;running?.cancel();running=null;busy=false;failed=false;unavailable=false;tickets=emptyList();devices=emptyList();incidents=emptyList();grants=emptyList();playback=null}
 DisposableEffect(owner){
  val observer=LifecycleEventObserver{_,e->when(e){Lifecycle.Event.ON_RESUME->foreground=true;Lifecycle.Event.ON_PAUSE,Lifecycle.Event.ON_STOP->{foreground=false;clear()};else->Unit}}
  owner?.lifecycle?.addObserver(observer);onDispose{owner?.lifecycle?.removeObserver(observer);running?.cancel()}
 }
 fun tr(fr:String,en:String,ff:String)=when(session.account.defaultLocale){"en"->en;"ff-CM"->ff;else->fr}
 fun execute(action:String,grant:NsBridgeGrant?=null,ticket:NsBridgeTicket?=null){
  if(!foreground||busy)return
  val current=actor;val g=++generation;busy=true;failed=false;unavailable=false;playback=null
  if(action=="support_list")tickets=emptyList()
  if(action=="snapshot"){devices=emptyList();incidents=emptyList()}
  if(action=="media_list")grants=emptyList()
  running=scope.launch{
   try{
    require(siteId in current.account.activeSiteIds)
    val body=JSONObject().put("p_org",nsBridgeId(current.account.organizationId)).put("p_site",nsBridgeId(siteId))
    val method=when(action){
     "support_list"->"ns_v1_my_support_requests"
     "forward"->{body.put("p_request",requireNotNull(ticket).id);"ns_v1_forward_support_ticket"}
     "snapshot"->"ns_v1_security_snapshot"
     "media_list"->"ns_v1_security_media_list"
     "media_open"->{body.put("p_grant",requireNotNull(grant).id);"ns_v1_security_media_open"}
     else->error("UNKNOWN_BRIDGE_ACTION")
    }
    val result=JSONObject(StaffRosterApi.call(current,"rpc/"+method,body))
    if(g!=generation||!foreground)return@launch
    if(result.getString("state")=="unavailable"){unavailable=true;return@launch}
    when(action){
     "support_list"->{require(result.getString("state")=="linked");tickets=result.bridgeRows("requests").map{it.bridgeTicket()}}
     "forward"->{val item=requireNotNull(ticket);require(result.getString("state")=="confirmed"&&result.getString("ticket_id")==item.id);val status=result.bridgeText("status");tickets=tickets.map{if(it.id==item.id)it.copy(status=status)else it}}
     "snapshot"->{require(result.getString("state")=="linked");devices=result.bridgeRows("devices").map{it.bridgeText("label")+" · "+it.bridgeText("kind")};incidents=result.bridgeRows("incidents").map{it.bridgeText("subject")+" · "+it.bridgeText("state")}}
     "media_list"->{require(result.getString("state")=="linked");grants=result.bridgeRows("grants").map{NsBridgeGrant(nsBridgeId(it.getString("id")),nsBridgeId(it.getString("device_id")),it.bridgeText("label"),Instant.parse(it.getString("expires_at")).toEpochMilli())}}
     "media_open"->{val expected=requireNotNull(grant);require(result.getString("state")=="authorized"&&result.getString("id")==expected.id&&result.getString("device_id")==expected.device);playback=nsBridgePlayback(result.getString("playback_url"),BuildConfig.SECURITY_MEDIA_ORIGIN,Instant.parse(result.getString("expires_at")).toEpochMilli(),System.currentTimeMillis())}
    }
   }catch(e:CancellationException){throw e}catch(_:Exception){if(g==generation&&foreground){failed=true;playback=null}}
   finally{if(g==generation)busy=false}
  }
 }
 Card{Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  if(!security){
   Text(tr("Support central","Central support","Ballal hakkunde"),style=MaterialTheme.typography.titleMedium)
   Text(tr("Demandes personnelles confirmées. Aucun appel ni chat n'est démarré ici.","Personal confirmed requests. No call or chat starts here.","Ɗaɓɓitanɗe maa tabbitinaaɗe. Noddaandu udditaaka ɗoo."))
   OutlinedButton(enabled=foreground&&!busy,onClick={execute("support_list")}){Text(tr("Actualiser mes demandes","Refresh my requests","Hesɗitin ɗaɓɓitanɗe am"))}
   tickets.forEach{t->Text(t.subject+" · "+(t.status?:tr("Non transmise","Not forwarded","Neldaaka")));if(t.status==null)Button(enabled=foreground&&!busy,onClick={execute("forward",ticket=t)}){Text(tr("Transmettre au support","Forward to support","Neldu to ballal"))}}
  }else{
   Text("NAXA SECURITY",style=MaterialTheme.typography.titleMedium)
   OutlinedButton(enabled=foreground&&!busy,onClick={execute("snapshot")}){Text(tr("Actualiser NAXA SECURITY","Refresh NAXA SECURITY","Hesɗitin NAXA SECURITY"))}
   devices.forEach{Text(it)};incidents.forEach{Text(it)}
   val configured=BuildConfig.SECURITY_MEDIA_ORIGIN.isNotBlank()
   if(!configured)Text(tr("Origine média non configurée.","Media origin not configured.","Iwdi widewoo teeltaaka."))
   OutlinedButton(enabled=foreground&&!busy&&configured,onClick={execute("media_list")}){Text(tr("Charger mes autorisations","Load my grants","Heɓ yamirooje am"))}
   grants.forEach{grant->Text(grant.label);Button(enabled=foreground&&!busy&&grant.expires>System.currentTimeMillis(),onClick={execute("media_open",grant=grant)}){Text(tr("Ouvrir la lecture","Open playback","Uddit widewoo"))}}
   playback?.let{p->key(p){
    val context=androidx.compose.ui.platform.LocalContext.current;val view=remember{VideoView(context)}
    var active by remember{mutableStateOf(true)}
    DisposableEffect(p){onDispose{active=false;view.stopPlayback()}}
    LaunchedEffect(p){delay((p.expires-System.currentTimeMillis()).coerceAtLeast(0));active=false;view.stopPlayback();playback=null}
    AndroidView(factory={view.apply{val controller=MediaController(context);controller.setAnchorView(this);setMediaController(controller);setOnPreparedListener{if(active&&foreground&&System.currentTimeMillis()<p.expires)start() else stopPlayback()};setOnErrorListener{_,_,_->if(active){failed=true;playback=null};true};setVideoURI(Uri.parse(p.url))}},modifier=Modifier.fillMaxWidth().height(220.dp))
    OutlinedButton(onClick={active=false;view.stopPlayback();playback=null}){Text(tr("Arrêter","Stop","Dartin"))}
   }}
  }
  if(unavailable)Text(tr("Service non raccordé ou non autorisé.","Service not linked or authorized.","Carwol jokkitaaka walla yamiraaka."))
  if(failed)Text(tr("Opération non confirmée.","Operation not confirmed.","Golle tabbitinaaka."),color=MaterialTheme.colorScheme.error)
 }}
}
