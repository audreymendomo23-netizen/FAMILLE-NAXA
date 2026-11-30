package cm.naxa.loyable
import android.util.Base64
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.*
import org.json.JSONObject
import java.net.URL
@Composable internal fun LoyableVideo(api:LoyableAuth,s:NativeSession,link:String,recording:String?,locale:String){
 val ctx=LocalContext.current;val scope=rememberCoroutineScope();var player by remember(link,recording){mutableStateOf<ExoPlayer?>(null)};var sid by remember(link,recording){mutableStateOf("")};var failed by remember(link,recording){mutableStateOf(false)}
 LaunchedEffect(link,recording){try{
 val d=withContext(Dispatchers.IO){api.transverse(s,"n6_camera_session",JSONObject().put("link_id",link).put("kind",if(recording==null)"live" else "replay").apply{if(recording!=null)put("recording_id",recording)})};sid=d.getString("session_id");val token=d.getString("token");require(token.matches(Regex("[a-f0-9]{64}")))
 val url=if(recording==null)d.getString("hls_url") else BuildConfig.LOYABLE_AUTH_URL.trimEnd('/')+"/recording/read/"+recording
 val u=URL(url);require(u.protocol=="https"&&u.userInfo==null&&u.query==null&&u.ref==null)
 val headers=if(recording==null)mapOf("Authorization" to ("Basic "+Base64.encodeToString(("loyable:"+token).toByteArray(),Base64.NO_WRAP)))else mapOf("Authorization" to ("Bearer "+token),"apikey" to BuildConfig.LOYABLE_PUBLIC_KEY)
 val factory=DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(false).setDefaultRequestProperties(headers)
 val p=ExoPlayer.Builder(ctx).setMediaSourceFactory(DefaultMediaSourceFactory(factory)).build();player=p;p.volume=0f;p.setMediaItem(MediaItem.fromUri(url));p.addListener(object:Player.Listener{override fun onPlayerError(error:androidx.media3.common.PlaybackException){failed=true;p.stop()}});p.prepare();p.playWhenReady=true
 delay(minOf(300000L,d.getLong("expires_in")*1000L));p.stop();failed=true
 }catch(e:CancellationException){throw e}catch(e:Exception){failed=true}finally{if(sid.isNotBlank())withContext(NonCancellable+Dispatchers.IO){runCatching{api.transverse(s,"n6_camera_session_revoke",JSONObject().put("session_id",sid))}}}}
 DisposableEffect(link,recording){onDispose{player?.release();player=null}}
 player?.let{p->AndroidView(factory={PlayerView(it).apply{this.player=p;useController=true}},modifier=Modifier.fillMaxWidth().height(240.dp))}
 if(failed)Text(when(locale){"ar"->"الفيديو غير متاح";"en"->"Video unavailable";else->"Vidéo indisponible"})
}
