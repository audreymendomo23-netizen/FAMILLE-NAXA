package cm.naxa.loyable
import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.LocationManager
import android.os.Build
import android.os.CancellationSignal
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import java.util.Locale
@Composable internal fun ApproximateLocationButton(en:Boolean,onLocation:(String,String)->Unit){
 val ctx=LocalContext.current;var message by remember{mutableStateOf("")};var signal by remember{mutableStateOf<CancellationSignal?>(null)}
 fun acquire(){
  if(ContextCompat.checkSelfPermission(ctx,Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED)return
  val manager=ctx.getSystemService(Context.LOCATION_SERVICE) as LocationManager
  fun accept(location:android.location.Location?){if(location==null||System.currentTimeMillis()-location.time>120000){message=if(en)"Location unavailable; search by city." else "Position indisponible ; recherchez par ville.";return};onLocation(String.format(Locale.US,"%.2f",location.latitude),String.format(Locale.US,"%.2f",location.longitude));message=""}
  try{val provider=LocationManager.NETWORK_PROVIDER;if(!manager.isProviderEnabled(provider)){accept(null);return};if(Build.VERSION.SDK_INT>=30){signal?.cancel();val next=CancellationSignal();signal=next;manager.getCurrentLocation(provider,next,ContextCompat.getMainExecutor(ctx)){loc->if(signal==next)accept(loc)}}else accept(manager.getLastKnownLocation(provider))}catch(_:Exception){accept(null)}
 }
 val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){granted->if(granted)acquire()else message=if(en)"Location not shared." else "Position non partagée."}
 DisposableEffect(Unit){onDispose{signal?.cancel()}}
 TextButton(onClick={if(ContextCompat.checkSelfPermission(ctx,Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED)acquire()else permission.launch(Manifest.permission.ACCESS_COARSE_LOCATION)}){Text(if(en)"Use approximate location" else "Utiliser ma position approximative")}
 if(message.isNotEmpty())Text(message)
}
