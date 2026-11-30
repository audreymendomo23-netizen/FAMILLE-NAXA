package cm.naxa.loyable
import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Handler
import android.os.Looper
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import kotlinx.coroutines.*
import org.json.JSONObject
import org.webrtc.EglBase
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoTrack
import java.util.UUID
@Composable internal fun LoyableSupportMedia(api:LoyableAuth,s:NativeSession,id:String,locale:String){
 val ctx=LocalContext.current;val scope=rememberCoroutineScope();val repo=remember(id){LoyableRtcRepository(api,s,id)};val channel=remember(id){LoyableRtcChannel(repo)}
 var client by remember(id){mutableStateOf<LoyableSupportRtcClient?>(null)};var status by remember(id){mutableStateOf("idle")};var confirmed by remember(id){mutableStateOf(false)};var remoteVisible by remember(id){mutableStateOf(false)};var muted by remember(id){mutableStateOf(false)};var consent by remember(id){mutableStateOf(false)}
 var remoteTrack by remember(id){mutableStateOf<VideoTrack?>(null)};var egl by remember(id){mutableStateOf<EglBase.Context?>(null)};var pollJob by remember(id){mutableStateOf<Job?>(null)}
 val handler=remember{Handler(Looper.getMainLooper())}
 val t=when(locale){"ar"->listOf("انضم إلى المكالمة","متصل","جارٍ الاتصال","إنهاء","كتم الصوت","مشاركة الشاشة","إيقاف المشاركة","المكالمة غير متاحة","أوافق على مشاركة شاشتي فقط");"en"->listOf("Join call","Connected","Connecting","End","Mute","Share screen","Stop sharing","Call unavailable","I consent to share only my screen");else->listOf("Rejoindre l’appel","Connecté","Connexion","Terminer","Couper le micro","Partager l’écran","Arrêter le partage","Appel indisponible","Je consens à partager uniquement mon écran")}
 fun shutdown(){pollJob?.cancel();pollJob=null;client?.close();client=null;confirmed=false;remoteVisible=false}
 fun join(){
 if(client!=null)return;status="connecting"
 val rtc=LoyableSupportRtcClient(ctx,repo,{v->handler.post{if(client!=null)status=v}},s.role=="support",{track,root->handler.post{remoteTrack=track;egl=root}});client=rtc
 pollJob=scope.launch{
  try{
   rtc.prepare(id,repo.ice(),channel);channel.broadcastSignal(JSONObject().put("kind","ready"));var cursor=0L;var beat=0L
   while(isActive){val d=channel.poll(cursor);confirmed=d.optString("state")=="connected";remoteVisible=d.optBoolean("screen_share")
    val rows=d.getJSONArray("rows");for(i in 0 until rows.length()){val m=rows.getJSONObject(i);cursor=maxOf(cursor,m.getLong("id"));val p=m.optJSONObject("payload")?:JSONObject();rtc.handleSignal(p.put("kind",m.getString("kind")))}
    if(System.currentTimeMillis()-beat>=10000){beat=System.currentTimeMillis();repo.call("n6_rtc_presence",JSONObject().put("connected",rtc.connected()));if(!rtc.connected())channel.broadcastSignal(JSONObject().put("kind","ready"))}
    delay(1000)
   }
  }catch(e:CancellationException){throw e}catch(e:Exception){status="failed";rtc.close();client=null}
 }
 }
 val mic=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){if(it)join()else status="failed"}
 val share=rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()){result->val permission=result.data;val rtc=client;if(result.resultCode==Activity.RESULT_OK&&permission!=null&&rtc!=null&&confirmed&&consent&&s.role!="support")scope.launch{try{rtc.startScreenShare(permission,UUID.randomUUID().toString())}catch(e:Exception){status="failed";shutdown()}}}
 DisposableEffect(id){onDispose{shutdown()}}
 if(client==null&&status!="ended")Button(onClick={if(ContextCompat.checkSelfPermission(ctx,Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)join()else mic.launch(Manifest.permission.RECORD_AUDIO)}){Text(t[0])}
 Text(when(status){"connected","screen_sharing"->t[1];"connecting","reconnecting"->t[2];"failed","disconnected"->t[7];"ended"->t[3];else->""})
 if(client!=null){Row{Checkbox(checked=muted,onCheckedChange={muted=it;client?.mute(it)});Text(t[4])}
 if(s.role=="support"&&remoteVisible&&remoteTrack!=null&&egl!=null){val track=remoteTrack!!;val root=egl!!;val view=remember(track,root){SurfaceViewRenderer(ctx).apply{init(root,null);setMirror(false);track.addSink(this)}};DisposableEffect(view){onDispose{track.removeSink(view);view.release()}};AndroidView(factory={view},modifier=Modifier.fillMaxWidth().height(220.dp))}
 if(s.role!="support"&&confirmed){if(status=="screen_sharing")TextButton(onClick={scope.launch{client?.stopScreenShare();consent=false}}){Text(t[6])}else{Row{Checkbox(checked=consent,onCheckedChange={consent=it});Text(t[8])};TextButton(enabled=consent,onClick={val manager=ctx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager;share.launch(manager.createScreenCaptureIntent())}){Text(t[5])}}}
 Button(onClick={scope.launch{try{client?.stopScreenShare();repo.call("n6_call_transition",JSONObject().put("action","end"))}catch(_:Exception){}finally{shutdown();status="ended"}}}){Text(t[3])}}
}
