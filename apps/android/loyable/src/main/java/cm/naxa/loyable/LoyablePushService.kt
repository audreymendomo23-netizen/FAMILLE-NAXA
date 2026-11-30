package cm.naxa.loyable
import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine
private fun generic(locale:String)=when(locale){"ar"->"تتوفر معلومات جديدة في LOYABLE.";"en"->"New information is available in LOYABLE.";"ff-CM"->"Humpito keso ena woodi e LOYABLE.";else->"Une nouvelle information vous attend dans LOYABLE."}
class LoyablePushService:FirebaseMessagingService(){
 override fun onMessageReceived(message:RemoteMessage){
  if(message.data["app"]!="loyable"||message.data["kind"]!="inbox")return
  if(Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(this,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return
  val manager=getSystemService(NotificationManager::class.java);val channel="loyable_inbox"
  manager.createNotificationChannel(NotificationChannel(channel,"LOYABLE",NotificationManager.IMPORTANCE_DEFAULT))
  val launch=PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  val locale=getSharedPreferences("loyable_locale",0).getString("locale","fr")?:"fr"
  manager.notify(6701,Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("LOYABLE").setContentText(generic(locale)).setVisibility(Notification.VISIBILITY_SECRET).setContentIntent(launch).setAutoCancel(true).build())
 }
}
@Composable internal fun LoyablePushRegistration(api:LoyableAuth,s:NativeSession,locale:String){
 val ctx=LocalContext.current;val scope=rememberCoroutineScope();var busy by remember{mutableStateOf(false)};var status by remember{mutableStateOf("")}
 fun register(){if(busy)return;busy=true;scope.launch{try{
  if(FirebaseApp.getApps(ctx).isEmpty())throw IllegalStateException("Firebase not configured")
  val token=suspendCancellableCoroutine<String>{c->FirebaseMessaging.getInstance().token.addOnSuccessListener{if(c.isActive)c.resume(it)}.addOnFailureListener{if(c.isActive)c.resumeWithException(it)}}
  withContext(Dispatchers.IO){api.transverse(s,"n6_push_register",JSONObject().put("token",token))}
  status=when(locale){"ar"->"تم تسجيل الجهاز";"en"->"Device registered";else->"Appareil enregistré"}
 }catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status=when(locale){"ar"->"الخدمة غير متاحة";"en"->"Service unavailable";else->"Service indisponible"}}finally{busy=false}}}
 val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){if(it)register()}
 TextButton(enabled=!busy,onClick={if(Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(ctx,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)permission.launch(Manifest.permission.POST_NOTIFICATIONS)else register()}){Text(when(locale){"ar"->"تفعيل إشعارات الهاتف";"en"->"Enable device notifications";else->"Activer les notifications de cet appareil"})}
 if(status.isNotBlank())Text(status)
}
