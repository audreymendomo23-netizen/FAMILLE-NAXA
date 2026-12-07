package cm.naxa.zipple

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Handler
import android.os.Looper
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext

/** Connectivity is a hint only: server receipts remain authoritative. */
@Composable
internal fun rememberZippleConnectivity():Boolean {
 val context=LocalContext.current.applicationContext
 val cm=remember(context){context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager}
 fun connected():Boolean=runCatching{cm.activeNetwork?.let{cm.getNetworkCapabilities(it)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)}==true}.getOrDefault(false)
 var online by remember(cm){mutableStateOf(connected())}
 DisposableEffect(cm){
  val handler=Handler(Looper.getMainLooper())
  var active=true
  fun update(){handler.post{if(active)online=connected()}}
  val callback=object:ConnectivityManager.NetworkCallback(){
   override fun onAvailable(network:Network){update()}
   override fun onLost(network:Network){update()}
   override fun onCapabilitiesChanged(network:Network,networkCapabilities:NetworkCapabilities){update()}
  }
  val registered=runCatching{cm.registerDefaultNetworkCallback(callback)}.isSuccess
  update()
  onDispose{active=false;if(registered)runCatching{cm.unregisterNetworkCallback(callback)}}
 }
 return online
}
