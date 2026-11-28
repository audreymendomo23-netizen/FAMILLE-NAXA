package cm.naxa.bootik
import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Looper
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeout
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import org.json.JSONObject
import org.json.JSONArray
import java.time.Instant
import java.util.UUID
// Fresh GPS acquisition reused from NAXA SERVICES b3f48e4306673af3a56a3fb006ef47f632c0f429; no background permission or tracking.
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

@Composable fun BootikAttendancePanel(api:BootikApi,session:BootikSession,site:String){
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 var activities by remember{mutableStateOf<List<JSONObject>>(emptyList())};var activity by remember{mutableStateOf("")};var data by remember{mutableStateOf<JSONObject?>(null)}
 var team by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var pending by remember{mutableStateOf<JSONObject?>(null)};var permissionAction by remember{mutableStateOf("")}
 val labels=mapOf("clock_in" to "Prise de service","break_start" to "Début de pause","break_end" to "Fin de pause","clock_out" to "Fin de service")
 fun rows(a:JSONArray?)=if(a==null)emptyList()else(0 until a.length()).map{a.getJSONObject(it)}
 suspend fun call(a:String,p:JSONObject)=api.operation(session,site,a,p)
 fun run(block:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{block()}catch(e:kotlinx.coroutines.TimeoutCancellationException){message="Position indisponible."}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Pointage non confirmé. Vérifiez le réseau, la position et les droits."}finally{busy=false}}}
 suspend fun refresh(){data=call("attendance-state",JSONObject().put("activity_id",activity).put("team",team))}
 suspend fun record(kind:String){
  if(pending==null){val p=JSONObject().put("activity_id",activity).put("request_id",UUID.randomUUID().toString()).put("kind",kind)
   if(kind in setOf("clock_in","clock_out")){val loc=freshAttendanceLocation(context);p.put("latitude",loc.latitude).put("longitude",loc.longitude).put("accuracy_m",loc.accuracy.toDouble()).put("gps_at",Instant.ofEpochMilli(loc.time).toString())};pending=p}
  val p=checkNotNull(pending);check(p.getString("kind")==kind);check(call("attendance-record",p).getString("event_id")==p.getString("request_id"));pending=null;message="Pointage confirmé.";try{refresh()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){data=null;message="Pointage confirmé. Rechargez votre présence."}
 }
 val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){granted->
  val kind=permissionAction;permissionAction="";if(granted[Manifest.permission.ACCESS_FINE_LOCATION]==true&&kind.isNotBlank())run{record(kind)}else message="Autorisation de position précise nécessaire."
 }
 Text("Présences et pointage",style=MaterialTheme.typography.titleMedium)
 Text("Position ponctuelle à l’arrivée et au départ. Aucun suivi continu.")
 Button(enabled=!busy&&pending==null,onClick={run{activities=rows(call("activities",JSONObject()).getJSONArray("activities"))}}){Text("Charger les activités de pointage")}
 activities.forEach{x->Row{RadioButton(activity==x.getString("id"),{activity=x.getString("id");data=null},enabled=!busy&&pending==null);Text(x.getString("display_name"))}}
 if(session.role!="staff")Row{Checkbox(team,{team=it;data=null},enabled=!busy&&pending==null);Text("Journal de l’équipe")}
 Button(enabled=!busy&&activity.isNotBlank()&&pending==null,onClick={run{refresh()}}){Text("Charger les présences")}
 val state=data?.optString("current_state")
 if(state!=null)Text("État personnel : "+(mapOf("off" to "Hors service","working" to "En service","paused" to "En pause","other_scope" to "Service ouvert ailleurs")[state]?:"Inconnu"))
 val actions=when(state){"off"->listOf("clock_in");"working"->listOf("break_start","clock_out");"paused"->listOf("break_end");else->emptyList()}
 actions.forEach{k->Button(enabled=!busy&&pending==null&&permissionAction.isBlank(),onClick={if(k in setOf("clock_in","clock_out")&&context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){permissionAction=k;permission.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION))}else run{record(k)}}){Text(labels.getValue(k))}}
 pending?.let{p->Button(enabled=!busy,onClick={run{record(p.getString("kind"))}}){Text("Réessayer le même pointage")};TextButton(enabled=!busy,onClick={pending=null;data=null;message="Rechargez les présences avant une nouvelle tentative."}){Text("Abandonner la tentative locale")}}
 rows(data?.optJSONArray("items")).forEach{x->Text(x.getString("occurred_at")+" · "+labels[x.getString("kind")]+" · "+(if(x.getString("actor")==session.member)"Moi" else x.getString("actor").take(8))+" · "+(if(x.getBoolean("gps_provided"))"Position déclarée" else "Sans GPS"))}
 Text("30 jours, 200 événements maximum. Position déclarée, non attestation matérielle.");Text(message)
}
