package cm.naxa.loyable
import org.json.JSONObject
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
internal data class LoyableIceServer(val urls:List<String>,val username:String,val credential:String)
internal class LoyableRtcRepository(private val api:LoyableAuth,private val s:NativeSession,private val id:String){
 suspend fun call(op:String,p:JSONObject=JSONObject())=withContext(Dispatchers.IO){api.transverse(s,op,p.put("call_id",id))}
 suspend fun ice():List<LoyableIceServer>{val a=call("n6_rtc_ice").getJSONArray("iceServers");return (0 until a.length()).map{i->val x=a.getJSONObject(i);val u=x.getJSONArray("urls");LoyableIceServer((0 until u.length()).map{u.getString(it)},x.getString("username"),x.getString("credential"))}}
 suspend fun screenShareEvent(callId:String,sessionId:String,action:String,reason:String?=null){require(callId==id);when(action){"consented"->Unit;"started"->call("n6_share_start",JSONObject().put("event_id",sessionId).put("consent",true));"stopped","denied"->call("n6_share_stop");else->throw IllegalArgumentException("action")}}
}
internal class LoyableRtcChannel(private val repo:LoyableRtcRepository){
 suspend fun broadcastSignal(signal:JSONObject){
  val kind=when(val k=signal.getString("kind")){"screen-share-started"->"share_started";"screen-share-stopped"->"share_stopped";"restart-request","hangup"->return;else->k}
  repo.call("n6_rtc_signal",JSONObject().put("kind",kind).put("payload",signal))
 }
 suspend fun poll(after:Long)=repo.call("n6_rtc_poll",JSONObject().put("after",after))
}
