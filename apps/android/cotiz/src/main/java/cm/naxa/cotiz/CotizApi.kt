package cm.naxa.cotiz
import org.json.JSONObject
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import java.util.UUID
internal class CotizConflict:Exception("conflict")
internal class CotizApi(private val endpoint:String){
 fun call(action:String,payload:JSONObject=JSONObject(),token:String="",id:String=UUID.randomUUID().toString()):Any {
  require(endpoint.startsWith("https://")){"Service non configuré"}
  val c=URL(endpoint).openConnection() as HttpsURLConnection
  try{c.requestMethod="POST";c.instanceFollowRedirects=false;c.connectTimeout=12000;c.readTimeout=18000;c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Cache-Control","no-store");if(token.isNotBlank())c.setRequestProperty("Authorization","Bearer $token");val body=JSONObject().put("action",action).put("payload",payload).put("request_id",id);c.outputStream.use{it.write(body.toString().toByteArray(Charsets.UTF_8))};if(c.responseCode !in 200..299){val failure=runCatching{JSONObject(c.errorStream?.bufferedReader()?.use{it.readText()}?:"{}").optString("error")}.getOrDefault("");if(c.responseCode==409&&failure=="conflict")throw CotizConflict();if(c.responseCode==409&&failure=="capacity_exceeded")error("Effectif maximal atteint / Capacity reached");error("Demande refusée ou service indisponible")};val value=c.inputStream.bufferedReader().use{it.readText()};return org.json.JSONTokener(value).nextValue()}finally{c.disconnect()}
 }
}
