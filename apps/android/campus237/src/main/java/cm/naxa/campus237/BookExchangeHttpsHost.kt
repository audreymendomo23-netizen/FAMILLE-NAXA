package cm.naxa.campus237

import cm.naxa.duo.offline.NativeWorkspaceHost
import cm.naxa.duo.offline.OutboxScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URI
import javax.net.ssl.HttpsURLConnection

// Inject only a token from the existing authenticated family session. Never persist it here.
fun interface BookSessionToken { suspend fun accessToken(scope:OutboxScope):String? }
class BookExchangeHttpsHost(
    private val delegate:NativeWorkspaceHost,
    origin:String,
    private val credentials:BookSessionToken,
    private val clock:()->Long=System::currentTimeMillis
):BookExchangeNativeHost,NativeWorkspaceHost by delegate {
    private val base=URI(origin).also{require(it.scheme=="https"&&it.host!=null&&it.userInfo==null&&it.rawQuery==null&&it.rawFragment==null&&it.path in listOf("","/"))}
    private val parentActions=setOf("appealExchangeReport","meeting","planMeeting","offerModeration","reportOffer","appealOffer","catalogue","browse","mine","publish","propose","transition","withdraw","subscribe","unsubscribe","alerts","sendMessage","conversation","reportExchange","stagePhoto","photosForOffer","photoContent","removePhoto")
    private val moderationActions=setOf("exchangeAppealQueue","reviewExchangeAppeal","offerReviewQueue","reviewOfferReport","reviewOfferAppeal","networkHoldQueue","reviewNetworkHold","moderationQueue","moderationPhotoContent","reviewPhoto","reviewExchangeReport")
    override suspend fun bookRequest(scope:OutboxScope,action:String,args:JSONObject):JSONObject? {
        val permission=when(action){in parentActions->"campus.books.access";in moderationActions->"campus.books.moderate";else->return null}
        val initial=session.value?:return null
        fun allowed()=session.value?.let{it.scope==scope&&it==initial&&it.expiresAt>clock()&&permission in it.permissions}==true
        if(scope.appId!="campus237"||!allowed()||args.has("action"))return null
        val token=credentials.accessToken(scope)?:return null
        if(!allowed()||!Regex("^[A-Za-z0-9._-]{20,8192}$").matches(token))return null
        val payload=JSONObject(args.toString()).put("action",action).toString().toByteArray(Charsets.UTF_8)
        if(payload.size>if(action=="stagePhoto")2900000 else 16384)return null
        return withContext(Dispatchers.IO){
            if(!allowed())return@withContext null
            val target=base.resolve(if(action in moderationActions)"/api/campus/book-moderation" else "/api/campus/book-exchange")
            val conn=target.toURL().openConnection() as HttpsURLConnection
            try{
                conn.instanceFollowRedirects=false;conn.connectTimeout=10000;conn.readTimeout=20000;conn.useCaches=false
                conn.requestMethod="POST";conn.doOutput=true;conn.setFixedLengthStreamingMode(payload.size)
                conn.setRequestProperty("Content-Type","application/json")
                conn.setRequestProperty("Origin",base.scheme+"://"+base.rawAuthority)
                conn.setRequestProperty("Authorization","Bearer "+token)
                conn.setRequestProperty("X-Campus-Native","1")
                conn.setRequestProperty("X-Campus-Organization",scope.organizationId)
                conn.setRequestProperty("X-Campus-Site",scope.siteId)
                conn.setRequestProperty("X-Campus-Actor",scope.memberId)
                conn.setRequestProperty("X-Campus-Device",scope.deviceId)
                conn.outputStream.use{it.write(payload)}
                if(conn.responseCode!=200||!allowed()||conn.contentType?.substringBefore(';')!="application/json")return@withContext null
                val bytes=java.io.ByteArrayOutputStream()
                conn.inputStream.use{input->val buf=ByteArray(8192);while(true){val n=input.read(buf);if(n<0)break;if(bytes.size()+n>4000000)return@withContext null;bytes.write(buf,0,n)}}
                val result=JSONObject(bytes.toString("UTF-8"))
                if(!allowed()||result.optLong("sessionExpiresAt",0)<=clock()||result.optString("status") !in setOf("available","committed"))return@withContext null
                // Server response is bound to exact actor/device/role, not only to a valid token.
                val role=if(permission=="campus.books.moderate")"moderator" else "parent"
                val material=org.json.JSONArray(listOf(scope.appId,scope.organizationId,scope.siteId,scope.memberId,scope.deviceId,role)).toString()
                val expected=java.security.MessageDigest.getInstance("SHA-256").digest(material.toByteArray(Charsets.UTF_8)).joinToString(""){"%02x".format(it)}
                if(result.optString("draftScope")!=expected)return@withContext null
                result
            }finally{conn.disconnect()}
        }
    }
}

// Application composition root can provide the already authenticated family host and token
// source, rather than requiring a second independent login or embedding an endpoint.
interface BookNativeTransportProvider {
    val bookOrigin:String
    val bookTokenSource:BookSessionToken
}
fun resolveBookNativeHost(application:android.app.Application):BookExchangeNativeHost?{
    val host=(application as? cm.naxa.duo.offline.NativeWorkspaceHostProvider)?.workspaceHost("campus237")?:return null
    if(host is BookExchangeNativeHost)return host
    val config=application as? BookNativeTransportProvider?:return null
    return BookExchangeHttpsHost(host,config.bookOrigin,config.bookTokenSource)
}
