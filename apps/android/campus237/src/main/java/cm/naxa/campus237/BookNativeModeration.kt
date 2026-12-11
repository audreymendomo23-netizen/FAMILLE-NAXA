package cm.naxa.campus237
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import cm.naxa.duo.offline.NativeWorkspaceSession
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import org.json.JSONObject

@Composable
internal fun BookNativeModeration(host:BookExchangeNativeHost,session:NativeWorkspaceSession,fr:Boolean=true){
    fun t(a:String,b:String)=bookText(fr,a,b)
    val coroutine=rememberCoroutineScope()
    var queue by remember{mutableStateOf<JSONObject?>(null)}
    var exchangeAppeals by remember{mutableStateOf<JSONObject?>(null)}
    var listings by remember{mutableStateOf<JSONObject?>(null)}
    var holds by remember{mutableStateOf<JSONObject?>(null)}
    var opened by remember{mutableStateOf<Map<String,JSONObject>>(emptyMap())}
    var busy by remember{mutableStateOf(false)}
    var status by remember{mutableStateOf("")}
    var serverExpiry by remember{mutableLongStateOf(session.expiresAt)}
    LaunchedEffect(serverExpiry){delay((serverExpiry-System.currentTimeMillis()).coerceAtLeast(0));queue=null;exchangeAppeals=null;listings=null;holds=null;opened=emptyMap();status=t("Session expirée. Actualisez.","Session expired. Refresh.")}
    fun live()=host.session.value?.let{it==session&&it.expiresAt>System.currentTimeMillis()&&"campus.books.moderate" in it.permissions}==true
    suspend fun call(action:String,args:JSONObject=JSONObject()):JSONObject{
        check(live());val r=host.bookRequest(session.scope,action,args)?:error("UNAVAILABLE")
        check(live()&&r.optString("status") in setOf("available","committed")&&r.optLong("sessionExpiresAt",0)>System.currentTimeMillis());serverExpiry=minOf(session.expiresAt,r.optLong("sessionExpiresAt"));return r
    }
    suspend fun reload(){opened=emptyMap();queue=call("moderationQueue")}
    fun run(block:suspend ()->Unit){if(busy)return;busy=true;status="";coroutine.launch{
        try{block()}catch(e:CancellationException){throw e}catch(_:Exception){queue=null;exchangeAppeals=null;listings=null;holds=null;opened=emptyMap();status=t("Accès ou opération non confirmé.","Access or operation not confirmed.")}finally{busy=false}
    }}
    LaunchedEffect(Unit){run{reload()}}
    Text("Direction — modération des manuels",style=MaterialTheme.typography.titleLarge)
    Button(enabled=!busy,onClick={run{reload()}}){Text(t("Actualiser","Refresh"))}
    if(queue==null)Text(t("File de modération indisponible.","Moderation queue unavailable."))
    Text(t("Photos à examiner — refuser visages, noms et coordonnées.","Review photos — reject faces, names and contact details."))
    for(p in bookRows(queue,"photos")){
        val id=p.optString("id");val photo=opened[id]?:p
        OutlinedButton(enabled=!busy,onClick={run{val b=call("moderationPhotoContent",bookArgs("photoId" to id)).getJSONObject("photo");check(b.optString("id")==id&&b.optInt("version")==p.optInt("version"));opened=opened+(id to b)}}){Text(t("Examiner la photo","Review photo"))}
        BookNativePhotoImage(photo,fr)
        fun review(outcome:String){run{call("reviewPhoto",bookArgs("photoId" to id,"expectedVersion" to p.optInt("version"),"outcome" to outcome,"reviewRef" to BookNativePolicy.newId()));reload()}}
        Button(enabled=!busy&&photo.optString("base64").isNotBlank(),onClick={review("approved")}){Text(t("Approuver","Approve"))}
        OutlinedButton(enabled=!busy,onClick={review("rejected")}){Text(t("Refuser","Reject"))}
    }
    Text(t("Litiges et signalements","Disputes and reports"))
    for(r in bookRows(queue,"reports")){
        Text(bookLabel(r.optString("reason"),fr)+" — "+bookLabel(r.optString("transactionState"),fr))
        if(!r.isNull("reportedMessage"))Text(r.optString("reportedMessage"))
        for((outcome,label) in listOf("dismissed" to "Rejeter le signalement","resolved" to "Clore après médiation","escalated" to "Maintenir le blocage")){
            OutlinedButton(enabled=!busy,onClick={run{call("reviewExchangeReport",bookArgs("reportId" to r.optString("id"),"expectedVersion" to r.optInt("version"),"outcome" to outcome,"reviewRef" to BookNativePolicy.newId()));reload()}}){Text(bookLabel(outcome,fr))}
        }
    }
    Text(t("Recours litiges","Transaction appeals"))
    OutlinedButton(modifier=Modifier.testTag("director-transaction-appeals"),enabled=!busy,onClick={run{exchangeAppeals=call("exchangeAppealQueue")}}){Text(t("Consulter","Review"))}
    for(v in bookRows(exchangeAppeals,"appeals")){
        Text(bookLabel(v.optString("reason"),fr)+" — "+bookLabel(v.optString("transactionState"),fr))
        for((outcome,label) in listOf("upheld" to "Maintenir / Uphold","reopened" to "Rouvrir / Reopen"))OutlinedButton(enabled=!busy,onClick={run{call("reviewExchangeAppeal",bookArgs("reportId" to v.optString("id"),"expectedVersion" to v.optInt("version"),"outcome" to outcome,"reviewRef" to BookNativePolicy.newId()));exchangeAppeals=call("exchangeAppealQueue")}}){Text(bookLabel(outcome,fr))}
    }
    Text(t("Annonces et recours","Listings and appeals"))
    OutlinedButton(modifier=Modifier.testTag("director-listings"),enabled=!busy,onClick={run{listings=call("offerReviewQueue")}}){Text(t("Consulter","Review"))}
    for(v in bookRows(listings,"reports")){
        Text(bookLabel(v.optString("reason"),fr)+" — "+bookLabel(v.optString("offerState"),fr))
        for((outcome,label) in listOf("dismissed" to "Rejeter / Dismiss","suspended" to "Suspendre / Suspend"))OutlinedButton(enabled=!busy&&(outcome!="suspended"||v.optString("offerState")=="published"),onClick={run{call("reviewOfferReport",bookArgs("reportId" to v.optString("id"),"expectedVersion" to v.optInt("version"),"offerVersion" to v.optInt("offerVersion"),"outcome" to outcome,"reviewRef" to BookNativePolicy.newId()));listings=call("offerReviewQueue")}}){Text(bookLabel(outcome,fr))}
    }
    for(v in bookRows(listings,"appeals")){
        Text(t("Recours — ","Appeal — ")+bookLabel(v.optString("reason"),fr))
        for((outcome,label) in listOf("upheld" to "Maintenir / Uphold","restored" to "Rétablir / Restore"))OutlinedButton(enabled=!busy,onClick={run{call("reviewOfferAppeal",bookArgs("offerId" to v.optString("id"),"expectedVersion" to v.optInt("version"),"outcome" to outcome,"reviewRef" to BookNativePolicy.newId()));listings=call("offerReviewQueue")}}){Text(bookLabel(outcome,fr))}
    }
    Text(t("Conventions révoquées","Revoked agreements"))
    OutlinedButton(modifier=Modifier.testTag("director-network-holds"),enabled=!busy,onClick={run{holds=call("networkHoldQueue")}}){Text(t("Dossiers bloqués","Blocked cases"))}
    for(v in bookRows(holds,"holds")){
        Text(bookLabel(v.optString("kind"),fr)+" — "+bookLabel(v.optString("state"),fr)+" — "+bookLabel(v.optString("mediation"),fr))
        if(v.optString("mediation")!="coordination_required")OutlinedButton(enabled=!busy,onClick={run{call("reviewNetworkHold",bookArgs("kind" to v.optString("kind"),"referenceId" to v.optString("id"),"eventId" to BookNativePolicy.newId(),"expectedVersion" to v.optInt("version"),"reviewRef" to BookNativePolicy.newId()));holds=call("networkHoldQueue")}}){Text(t("Demander coordination","Request coordination"))}
    }
    if(status.isNotBlank())Text(status)
}
