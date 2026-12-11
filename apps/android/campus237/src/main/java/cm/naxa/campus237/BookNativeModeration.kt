package cm.naxa.campus237
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import cm.naxa.duo.offline.NativeWorkspaceSession
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import org.json.JSONObject

@Composable
internal fun BookNativeModeration(host:BookExchangeNativeHost,session:NativeWorkspaceSession){
    val coroutine=rememberCoroutineScope()
    var queue by remember{mutableStateOf<JSONObject?>(null)}
    var opened by remember{mutableStateOf<Map<String,JSONObject>>(emptyMap())}
    var busy by remember{mutableStateOf(false)}
    var status by remember{mutableStateOf("")}
    var serverExpiry by remember{mutableLongStateOf(session.expiresAt)}
    LaunchedEffect(serverExpiry){delay((serverExpiry-System.currentTimeMillis()).coerceAtLeast(0));queue=null;opened=emptyMap();status="Session expirée. Actualisez."}
    fun live()=host.session.value?.let{it==session&&it.expiresAt>System.currentTimeMillis()&&"campus.books.moderate" in it.permissions}==true
    suspend fun call(action:String,args:JSONObject=JSONObject()):JSONObject{
        check(live());val r=host.bookRequest(session.scope,action,args)?:error("UNAVAILABLE")
        check(live()&&r.optString("status") in setOf("available","committed")&&r.optLong("sessionExpiresAt",0)>System.currentTimeMillis());serverExpiry=minOf(session.expiresAt,r.optLong("sessionExpiresAt"));return r
    }
    suspend fun reload(){opened=emptyMap();queue=call("moderationQueue")}
    fun run(block:suspend ()->Unit){if(busy)return;busy=true;status="";coroutine.launch{
        try{block()}catch(e:CancellationException){throw e}catch(_:Exception){queue=null;opened=emptyMap();status="Accès ou opération non confirmé."}finally{busy=false}
    }}
    LaunchedEffect(Unit){run{reload()}}
    Text("Direction — modération des manuels",style=MaterialTheme.typography.titleLarge)
    Button(enabled=!busy,onClick={run{reload()}}){Text("Actualiser")}
    if(queue==null)Text("File de modération indisponible.")
    Text("Photos à examiner — refuser visages, noms et coordonnées.")
    for(p in bookRows(queue,"photos")){
        val id=p.optString("id");val photo=opened[id]?:p
        OutlinedButton(enabled=!busy,onClick={run{val b=call("moderationPhotoContent",bookArgs("photoId" to id)).getJSONObject("photo");check(b.optString("id")==id&&b.optInt("version")==p.optInt("version"));opened=opened+(id to b)}}){Text("Examiner la photo")}
        BookNativePhotoImage(photo)
        fun review(outcome:String){run{call("reviewPhoto",bookArgs("photoId" to id,"expectedVersion" to p.optInt("version"),"outcome" to outcome,"reviewRef" to BookNativePolicy.newId()));reload()}}
        Button(enabled=!busy&&photo.optString("base64").isNotBlank(),onClick={review("approved")}){Text("Approuver")}
        OutlinedButton(enabled=!busy,onClick={review("rejected")}){Text("Refuser")}
    }
    Text("Litiges et signalements")
    for(r in bookRows(queue,"reports")){
        Text(r.optString("reason")+" — "+r.optString("transactionState"))
        if(!r.isNull("reportedMessage"))Text(r.optString("reportedMessage"))
        for((outcome,label) in listOf("dismissed" to "Rejeter le signalement","resolved" to "Clore après médiation","escalated" to "Maintenir le blocage")){
            OutlinedButton(enabled=!busy,onClick={run{call("reviewExchangeReport",bookArgs("reportId" to r.optString("id"),"expectedVersion" to r.optInt("version"),"outcome" to outcome,"reviewRef" to BookNativePolicy.newId()));reload()}}){Text(label)}
        }
    }
    if(status.isNotBlank())Text(status)
}
