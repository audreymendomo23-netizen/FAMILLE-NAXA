package cm.naxa.loyable
// Reprise du contrat NAXA SERVICES: action/app_code, compte interne, appareil et rotation.
import android.content.Context
import org.json.JSONObject
import java.net.URL
import java.util.UUID
import javax.net.ssl.HttpsURLConnection
internal data class NativeSession(val member:String,val org:String,val role:String,val expiresAt:Long,val access:String,val refresh:String?,val device:String,val mustChange:Boolean,val legalAccepted:Boolean,val discoveryCompleted:Boolean=false,val tourCompleted:Boolean=false)
internal object NativeScope {
 fun valid(app:String,member:String,org:String,role:String,expiry:Long,now:Long)=app=="LOYABLE"&&member.isNotBlank()&&org.isNotBlank()&&role in setOf("owner","manager","concierge","tenant","publisher","support")&&expiry>now
}
internal fun validRefresh(token:String)=token.isNotEmpty()&&token.length<=3000&&!token.any{it.isWhitespace()}
internal class AuthFailure(val status:Int):IllegalStateException("request_failed")
internal class LoyableAuth(private val context:Context,private val endpoint:String=BuildConfig.LOYABLE_AUTH_URL,private val publicKey:String=BuildConfig.LOYABLE_PUBLIC_KEY){
 private val prefs=context.getSharedPreferences("loyable_installation",Context.MODE_PRIVATE)
 private val installation=prefs.getString("id",null)?:UUID.randomUUID().toString().also{check(prefs.edit().putString("id",it).commit())}
 private fun device()=JSONObject().put("installation_id",installation).put("platform","android").put("label",android.os.Build.MODEL)
 fun login(identifier:String,password:String,remember:Boolean):NativeSession{
  require(identifier.trim().uppercase().matches(Regex("LY-[A-Z0-9]{4,12}"))&&password.isNotBlank())
  return parse(request("login",JSONObject().put("identifier",identifier.trim().uppercase()).put("password",password).put("remember_device",remember)))
 }
 fun refresh(token:String):NativeSession{require(validRefresh(token));return parse(request("refresh",JSONObject().put("refresh_token",token).put("remember_device",true)))}
 fun recovery(identifier:String,note:String){require(identifier.isNotBlank());check(request("request_recovery",JSONObject().put("identifier",identifier.trim().uppercase()).put("request_note",note.take(500))).optBoolean("accepted"))}
 fun changePassword(session:NativeSession,current:String,next:String,remember:Boolean):NativeSession{
  require(current.isNotBlank()&&next.length in 10..256)
  return parse(request("change_password",JSONObject().put("current_password",current).put("new_password",next).put("refresh_token",session.refresh).put("remember_device",remember),session.access))
 }
 fun legalDocuments(token:String,locale:String):org.json.JSONArray=request("get_legal_documents",JSONObject().put("locale",locale),token).getJSONArray("documents")
 fun acceptLegal(token:String,kind:String,version:String,locale:String){check(request("accept_legal_document",JSONObject().put("kind",kind).put("version",version).put("locale",locale).put("accepted",true),token).optBoolean("accepted"))}
 fun onboard(token:String,step:String){val r=request("complete_onboarding_step",JSONObject().put("step",step),token);check(r.optBoolean("completed")&&r.optString("step")==step)}
 fun verifyPinReset(token:String,password:String){require(password.isNotBlank()&&password.length<=256);check(request("verify_pin_reset",JSONObject().put("current_password",password),token).optBoolean("verified"))}
 fun logout(token:String){request("logout",JSONObject(),token)}
 private fun parse(j:JSONObject):NativeSession{
  val a=j.getJSONObject("account");val member=a.getString("member_id");val org=a.getString("organization_id");val role=a.getString("role_code")
  val ttl=j.getLong("expires_in");require(ttl in 1..86400)
  val now=System.currentTimeMillis();val expiry=now+ttl*1000
  require(NativeScope.valid(j.getString("app_code").uppercase(),member,org,role,expiry,now))
  val sites=a.getJSONArray("active_site_ids");val ids=(0 until sites.length()).map{sites.getString(it)}
  require(ids.all{it.isNotBlank()}&&ids.distinct().size==ids.size)
  val access=j.getString("access_token");val refresh=j.getString("refresh_token");val device=j.getString("device_id")
  require(access.length>=20&&validRefresh(refresh)&&device.isNotBlank())
  val legal=a.optJSONArray("accepted_legal_documents");val versions=(0 until (legal?.length()?:0)).map{legal!!.getString(it)}
  return NativeSession(member,org,role,expiry,access,refresh,device,j.getBoolean("require_password_change"),"terms:2026-11-v1" in versions&&"privacy:2026-11-v1" in versions,a.optBoolean("discovery_completed"),a.optBoolean("tour_completed"))
 }
 private fun request(action:String,body:JSONObject,token:String?=null):JSONObject{
  require(endpoint.startsWith("https://")&&publicKey.isNotBlank())
  val url=URL(endpoint);require(url.protocol=="https"&&url.userInfo==null&&url.query==null&&url.ref==null)
  val c=url.openConnection() as HttpsURLConnection
  try{c.instanceFollowRedirects=false;c.requestMethod="POST";c.connectTimeout=10000;c.readTimeout=10000;c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Cache-Control","no-store");c.setRequestProperty("apikey",publicKey);c.setRequestProperty("Authorization","Bearer "+(token?:publicKey))
   val bytes=body.put("action",action).put("app_code","loyable").put("device",device()).toString().toByteArray(Charsets.UTF_8);c.setFixedLengthStreamingMode(bytes.size);c.outputStream.use{it.write(bytes)}
   if(c.responseCode !in 200..299)throw AuthFailure(c.responseCode)
   return if(c.responseCode==204)JSONObject() else JSONObject(c.inputStream.bufferedReader().use{it.readText()}.ifBlank{"{}"})
  }finally{c.disconnect()}
 }
}
