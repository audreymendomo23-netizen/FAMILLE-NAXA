package cm.naxa.campus237

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream

internal typealias BookCall = suspend (String,JSONObject)->JSONObject
internal typealias BookRun = (suspend ()->Unit)->Unit
internal fun bookRows(b:JSONObject?,key:String):List<JSONObject>{
    val a=b?.optJSONArray(key)?:return emptyList();require(a.length()<=500)
    return (0 until a.length()).mapNotNull{a.optJSONObject(it)}
}
internal fun bookArgs(vararg args:Pair<String,Any?>)=JSONObject().apply{args.forEach{(k,v)->put(k,v?:JSONObject.NULL)}}
private suspend fun pngFor(context:android.content.Context,uri:Uri):String=withContext(Dispatchers.IO){
    // Decode bounds before allocating; reject unreasonable dimensions and use sampling.
    val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
    context.contentResolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,bounds);Unit}?:error("PHOTO")
    require(bounds.outWidth in 1..12000&&bounds.outHeight in 1..12000)
    var sample=1;while(maxOf(bounds.outWidth,bounds.outHeight)/sample>2560)sample*=2
    val original=context.contentResolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,BitmapFactory.Options().apply{inSampleSize=sample})}?:error("PHOTO")
    var scaled=original
    try{
        val ratio=minOf(1.0,1280.0/maxOf(original.width,original.height))
        scaled=Bitmap.createScaledBitmap(original,maxOf(1,(original.width*ratio).toInt()),maxOf(1,(original.height*ratio).toInt()),true)
        fun encode(b:Bitmap)=ByteArrayOutputStream().use{check(b.compress(Bitmap.CompressFormat.PNG,100,it));it.toByteArray()}
        var bytes=encode(scaled)
        if(bytes.size>2097152){val small=Bitmap.createScaledBitmap(scaled,maxOf(1,scaled.width*7/10),maxOf(1,scaled.height*7/10),true);try{bytes=encode(small)}finally{if(small!==scaled&&small!==original)small.recycle()}}
        require(bytes.size<=2097152);Base64.encodeToString(bytes,Base64.NO_WRAP)
    }finally{if(scaled!==original)scaled.recycle();original.recycle()}
}
@Composable
internal fun BookNativePhotoImage(photo:JSONObject,fr:Boolean=true){
    val base=photo.optString("base64")
    val bitmap=remember(base){runCatching{
        require(photo.optString("mime")=="image/png"&&base.length in 1..2800000)
        val b=Base64.decode(base,Base64.DEFAULT);val o=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeByteArray(b,0,b.size,o)
        require(o.outWidth in 1..1280&&o.outHeight in 1..1280);BitmapFactory.decodeByteArray(b,0,b.size)
    }.getOrNull()}
    if(bitmap!=null)Image(bitmap.asImageBitmap(),contentDescription=bookText(fr,"Photo du manuel","Textbook photo"),modifier=Modifier.fillMaxWidth().heightIn(max=320.dp))
}
@Composable
internal fun BookNativePhotos(offer:JSONObject,owner:Boolean,busy:Boolean,call:BookCall,run:BookRun,fr:Boolean=true){
    val context=LocalContext.current
    val oid=offer.optString("id");val school=offer.optString("schoolId")
    var photos by remember(oid,school){mutableStateOf(emptyList<JSONObject>())}
    suspend fun load(){photos=bookRows(call("photosForOffer",bookArgs("offerSchoolId" to school,"offerId" to oid)),"photos")}
    val picker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->if(uri!=null)run{
        val base=pngFor(context,uri);call("stagePhoto",bookArgs("offerId" to oid,"photoId" to BookNativePolicy.newId(),"base64" to base));load()
    }}
    OutlinedButton(enabled=!busy,onClick={run{load()}}){Text(bookText(fr,"Voir les photos","View photos"))}
    for(p in photos){val pid=p.optString("id")
        Text(bookLabel(p.optString("state"),fr))
        if(p.optBoolean("hasBlob")&&!p.has("base64"))OutlinedButton(enabled=!busy,onClick={run{
            val image=call("photoContent",bookArgs("offerSchoolId" to school,"offerId" to oid,"photoId" to pid)).getJSONObject("photo")
            check(image.optString("id")==pid);photos=photos.map{if(it.optString("id")==pid)image else it}
        }}){Text(bookText(fr,"Ouvrir la photo","Open photo"))}
        BookNativePhotoImage(p,fr)
        if(owner)OutlinedButton(enabled=!busy,onClick={run{call("removePhoto",bookArgs("photoId" to pid,"expectedVersion" to p.optInt("version")));load()}}){Text(bookText(fr,"Retirer la photo","Remove photo"))}
    }
    if(owner&&offer.optString("state")=="published")OutlinedButton(enabled=!busy,onClick={picker.launch("image/*")}){Text(bookText(fr,"Ajouter une photo du manuel","Add textbook photo"))}
}
@Composable
internal fun BookNativeConversation(exchange:JSONObject,busy:Boolean,call:BookCall,run:BookRun,fr:Boolean=true){
    val eid=exchange.optString("id");val school=exchange.optString("exchangeSchoolId")
    var thread by remember(eid,school){mutableStateOf<JSONObject?>(null)}
    var draft by remember(eid,school){mutableStateOf("")}
    var reason by remember(eid,school){mutableStateOf("book_condition")}
    fun scope(vararg pairs:Pair<String,Any?>)=bookArgs("exchangeId" to eid,"exchangeSchoolId" to school,*pairs)
    suspend fun load(){thread=call("conversation",scope("pageSize" to 50))}
    suspend fun report(r:String,mid:String?=null){call("reportExchange",scope("reportId" to BookNativePolicy.newId(),"reason" to r).apply{if(mid!=null)put("messageId",mid)});load()}
    OutlinedButton(enabled=!busy,onClick={run{load()}}){Text(bookText(fr,"Conversation privée","Private conversation"))}
    if(thread!=null){
        for(m in bookRows(thread,"messages")){Text((if(m.optBoolean("mine"))bookText(fr,"Moi : ","Me: ") else bookText(fr,"Autre parent : ","Other parent: "))+m.optString("text"));if(!m.optBoolean("mine"))TextButton(enabled=!busy,onClick={run{report("inappropriate_message",m.optString("id"))}}){Text(bookText(fr,"Signaler ce message","Report message"))}}
        thread?.optJSONObject("nextCursor")?.let{cursor->OutlinedButton(enabled=!busy,onClick={run{val next=call("conversation",scope("pageSize" to 50,"cursor" to cursor));val all=(bookRows(thread,"messages")+bookRows(next,"messages")).distinctBy{it.optString("id")};thread=next.put("messages",org.json.JSONArray(all))}}){Text(bookText(fr,"Messages suivants","More messages"))}}
        for(r in bookRows(thread,"reports")){Text(bookText(fr,"Signalement : ","Report: ")+bookLabel(r.optString("reason"),fr)+" — "+bookLabel(r.optString("state"),fr));if(r.has("appeal"))Text(bookText(fr,"Recours — ","Appeal — ")+bookLabel(r.optString("appeal"),fr));if(r.optString("state")=="closed"&&!r.has("appeal"))OutlinedButton(enabled=!busy,onClick={run{call("appealExchangeReport",scope("reportId" to r.optString("id"),"expectedVersion" to r.optInt("version"),"eventId" to BookNativePolicy.newId()));load()}}){Text(bookText(fr,"Contester","Appeal"))}}
        if(thread?.optBoolean("canSend")==true){OutlinedTextField(value=draft,onValueChange={draft=it.take(1000)},label={Text(bookText(fr,"Message sans coordonnées personnelles","Message without personal contact details"))});Button(enabled=!busy&&draft.isNotBlank(),onClick={run{call("sendMessage",scope("messageId" to BookNativePolicy.newId(),"text" to draft));draft="";load()}}){Text(bookText(fr,"Envoyer","Send"))}}
        if(exchange.optString("state") in setOf("proposed","accepted","completed")){
            for(r in listOf("book_condition","wrong_edition","non_delivery","payment_disagreement","inappropriate_message","privacy","fraud","other"))FilterChip(selected=reason==r,onClick={reason=r},label={Text(bookLabel(r,fr))})
            OutlinedButton(enabled=!busy,onClick={run{report(reason)}}){Text(bookText(fr,"Signaler un problème","Report a problem"))}
        }
    }
}

@Composable
internal fun BookNativeMeeting(exchange:JSONObject,busy:Boolean,call:BookCall,run:BookRun,fr:Boolean=true,refresh:suspend ()->Unit){
    val id=exchange.optString("id");val school=exchange.optString("exchangeSchoolId")
    var data by remember(id,school,exchange.optInt("version")){mutableStateOf<JSONObject?>(null)}
    var hours by remember(id,school){mutableStateOf("24")}
    var venue by remember(id,school){mutableStateOf("public_place")}
    fun args(vararg pairs:Pair<String,Any?>)=bookArgs("exchangeId" to id,"exchangeSchoolId" to school,*pairs)
    suspend fun load(){data=call("meeting",args())}
    fun plan(action:String){run{val current=data?:error("MEETING");val p=args("eventId" to BookNativePolicy.newId(),"expectedVersion" to current.optInt("exchangeVersion"),"meetingAction" to action);if(action=="propose"){val h=hours.toLongOrNull()?.takeIf{it in 1..720}?:error("TIME");p.put("at",System.currentTimeMillis()+h*3600000L).put("venue",venue)};call("planMeeting",p);load();refresh()}}
    OutlinedButton(enabled=!busy,onClick={run{load()}}){Text(bookText(fr,"Rendez-vous","Meeting"))}
    data?.let{d->val m=d.optJSONObject("meeting");if(m!=null)Text(java.text.DateFormat.getDateTimeInstance().format(java.util.Date(m.optLong("at")))+" — "+bookLabel(m.optString("venue"),fr)+" — "+bookLabel(m.optString("state"),fr))
        if(d.optBoolean("canPlan")){
            if(m?.optString("state")!="confirmed"){
                OutlinedTextField(value=hours,onValueChange={hours=it.filter(Char::isDigit).take(3)},label={Text(bookText(fr,"Dans combien d'heures ?","Hours from now"))})
                for((v,label) in listOf("public_place" to "Lieu public / Public place","school_authorized" to "École autorisée / Authorized school"))FilterChip(selected=venue==v,onClick={venue=v},label={Text(bookLabel(v,fr))})
                Button(enabled=!busy&&(hours.toIntOrNull()?:0) in 1..720,onClick={plan("propose")}){Text(bookText(fr,"Proposer","Propose"))}
            }
            if(m!=null&&m.optString("state")=="proposed"&&!m.optBoolean("proposedByMe")){Button(enabled=!busy,onClick={plan("accept")}){Text(bookText(fr,"Accepter","Accept"))};OutlinedButton(enabled=!busy,onClick={plan("decline")}){Text(bookText(fr,"Refuser","Decline"))}}
            if(m?.optString("state") in setOf("proposed","confirmed"))OutlinedButton(enabled=!busy,onClick={plan("cancel")}){Text(bookText(fr,"Annuler","Cancel"))}
        }
    }
}
@Composable
internal fun BookNativeListingReport(offer:JSONObject,busy:Boolean,call:BookCall,run:BookRun,fr:Boolean=true){
    var reason by remember(offer.optString("id")){mutableStateOf("privacy")};var done by remember(offer.optString("id")){mutableStateOf(false)}
    for(r in listOf("book_condition","wrong_edition","privacy","fraud","other"))FilterChip(selected=reason==r,onClick={reason=r},label={Text(bookLabel(r,fr))})
    OutlinedButton(enabled=!busy&&!done,onClick={run{call("reportOffer",bookArgs("offerSchoolId" to offer.optString("schoolId"),"offerId" to offer.optString("id"),"reportId" to BookNativePolicy.newId(),"reason" to reason));done=true}}){Text(bookText(fr,"Signaler l'annonce","Report listing"))}
}
@Composable
internal fun BookNativeAppeal(offer:JSONObject,busy:Boolean,call:BookCall,run:BookRun,fr:Boolean=true,refresh:suspend ()->Unit){
    var state by remember(offer.optString("id"),offer.optInt("version")){mutableStateOf<JSONObject?>(null)}
    OutlinedButton(enabled=!busy,onClick={run{state=call("offerModeration",bookArgs("offerId" to offer.optString("id")))}}){Text(bookText(fr,"État du recours","Appeal status"))}
    state?.let{v->Text(bookLabel(v.optString("decision"),fr)+" — "+bookLabel(v.optString("appeal"),fr));if(v.optString("state")=="suspended"&&v.isNull("appeal"))OutlinedButton(enabled=!busy,onClick={run{call("appealOffer",bookArgs("offerId" to offer.optString("id"),"expectedVersion" to v.optInt("version"),"eventId" to BookNativePolicy.newId()));refresh()}}){Text(bookText(fr,"Contester","Appeal"))}}
}
