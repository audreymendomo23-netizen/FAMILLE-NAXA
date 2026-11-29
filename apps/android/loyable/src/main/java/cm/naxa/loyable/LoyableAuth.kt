package cm.naxa.loyable
// Transport adapted from ZippleAuth.kt (HTTPS, redirect denied, scoped response).
import org.json.JSONObject
import java.net.URL
import javax.net.ssl.HttpsURLConnection
internal data class NativeSession(val member:String,val org:String,val role:String,val expiresAt:Long,val access:String,val refresh:String?)
internal object NativeScope {
 fun valid(app:String,member:String,org:String,role:String,expiry:Long,now:Long)=app=="LOYABLE"&&member.isNotBlank()&&org.isNotBlank()&&role in setOf("owner","manager","concierge","tenant","publisher","support")&&expiry>now
}
internal class LoyableAuth(private val endpoint:String){
 fun login(identifier:String,password:String,remember:Boolean):NativeSession{
  require(identifier.isNotBlank()&&password.isNotBlank())
  return parse(request("login",JSONObject().put("identifier",identifier.trim()).put("password",password).put("remember_device",remember)))
 }
 fun refresh(token:String):NativeSession{require(token.length>=20);return parse(request("refresh",JSONObject().put("refresh_token",token)))}
 fun recovery(identifier:String){require(identifier.isNotBlank());request("recovery",JSONObject().put("identifier",identifier.trim()))}
 fun logout(token:String){request("logout",JSONObject(),token)}
 private fun parse(j:JSONObject):NativeSession{
  val member=j.getString("member_id");val org=j.getString("organization_id");val role=j.getString("role");val expiry=j.getLong("expires_at")
  require(NativeScope.valid(j.getString("app_id"),member,org,role,expiry,System.currentTimeMillis()))
  val sites=j.getJSONArray("sites");val ids=(0 until sites.length()).map{sites.getJSONObject(it).getString("id")}
  require(ids.all{it.isNotBlank()}&&ids.distinct().size==ids.size)
  val access=j.getString("access_token");require(access.length>=20)
  return NativeSession(member,org,role,expiry,access,j.optString("refresh_token").takeIf{it.length>=20})
 }
 private fun request(action:String,body:JSONObject,token:String?=null):JSONObject{
  require(endpoint.startsWith("https://"))
  val url=URL(endpoint.trimEnd('/')+"/"+action);require(url.protocol=="https"&&url.userInfo==null&&url.query==null&&url.ref==null)
  val c=url.openConnection() as HttpsURLConnection
  try{c.instanceFollowRedirects=false;c.requestMethod="POST";c.connectTimeout=10000;c.readTimeout=10000;c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Cache-Control","no-store");token?.let{c.setRequestProperty("Authorization","Bearer "+it)}
   val bytes=body.put("app_id","LOYABLE").toString().toByteArray(Charsets.UTF_8);c.setFixedLengthStreamingMode(bytes.size);c.outputStream.use{it.write(bytes)}
   require(c.responseCode in 200..299);return if(c.responseCode==204)JSONObject() else JSONObject(c.inputStream.bufferedReader().use{it.readText()}.ifBlank{"{}"})
  }finally{c.disconnect()}
 }
}
