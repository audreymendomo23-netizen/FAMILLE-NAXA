package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import java.net.HttpURLConnection
import java.net.URI
@Serializable data class IsolatedObservation(val eventId:String,val caseId:String,val observedAt:String,val note:String,val severity:Int)
@Serializable data class IsolatedReceipt(val eventId:String,val caseId:String,val state:String,val scope:String)
@Serializable data class IsolatedPullRequest(val caseId:String)
@Serializable data class IsolatedRemoteObservation(val id:String,val caseId:String,val observedAt:String,val note:String,val severity:Int)
@Serializable data class IsolatedSnapshot(val scope:String,val caseId:String,val observations:List<IsolatedRemoteObservation>)
object IsolatedObservationTransport {
 // Test-only loopback transport, not connected to native journal or production.
 fun push(base:String,token:String,org:String,observation:IsolatedObservation):IsolatedReceipt {
  val uri=URI(base);require(uri.scheme=="http"&&uri.host=="127.0.0.1"&&uri.port>0&&uri.rawPath.isNullOrEmpty()&&uri.rawUserInfo==null&&uri.rawQuery==null&&uri.rawFragment==null&&token.isNotBlank())
  val c=URI(base+"/v1/sync/observation").toURL().openConnection() as HttpURLConnection
  try{c.instanceFollowRedirects=false;c.connectTimeout=5000;c.readTimeout=10000;c.requestMethod="POST";c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Authorization","Bearer "+token)
   c.outputStream.use{it.write(Json.encodeToString(observation).toByteArray(Charsets.UTF_8))}
   require(c.responseCode==200);val raw=c.inputStream.use{input->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(1024);while(true){val n=input.read(buf);if(n<0)break;require(out.size()+n<=16384);out.write(buf,0,n)};out.toByteArray()}
   val receipt=Json.decodeFromString<IsolatedReceipt>(raw.toString(Charsets.UTF_8));require(receipt.eventId==observation.eventId&&receipt.caseId==observation.caseId&&receipt.scope==org&&receipt.state=="acknowledged");return receipt
  }finally{c.disconnect()}
 }

 fun pull(base:String,token:String,org:String,caseId:String):List<IsolatedRemoteObservation>{
  val uri=URI(base);require(uri.scheme=="http"&&uri.host=="127.0.0.1"&&uri.port>0&&uri.rawPath.isNullOrEmpty()&&uri.rawUserInfo==null&&uri.rawQuery==null&&uri.rawFragment==null&&token.isNotBlank())
  val c=URI(base+"/v1/sync/pull").toURL().openConnection() as HttpURLConnection
  try{c.instanceFollowRedirects=false;c.connectTimeout=5000;c.readTimeout=10000;c.requestMethod="POST";c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Authorization","Bearer "+token)
   c.outputStream.use{it.write(Json.encodeToString(IsolatedPullRequest(caseId)).toByteArray(Charsets.UTF_8))}
   require(c.responseCode==200);val raw=c.inputStream.use{input->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(1024);while(true){val n=input.read(buf);if(n<0)break;require(out.size()+n<=131072);out.write(buf,0,n)};out.toByteArray()}
   val snapshot=Json.decodeFromString<IsolatedSnapshot>(raw.toString(Charsets.UTF_8));require(snapshot.scope==org&&snapshot.caseId==caseId&&snapshot.observations.size<=100&&snapshot.observations.map{it.id}.distinct().size==snapshot.observations.size&&snapshot.observations.all{it.caseId==caseId&&it.id.isNotBlank()&&it.note.length<=500&&it.severity in 0..5&&it.observedAt.isNotBlank()});return snapshot.observations
  }finally{c.disconnect()}
 }
}
