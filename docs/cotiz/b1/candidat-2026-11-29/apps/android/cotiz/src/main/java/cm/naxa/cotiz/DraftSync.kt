package cm.naxa.cotiz
import android.content.Context
import androidx.room.Room
import org.json.JSONObject
import java.util.UUID
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
internal class DraftSync(context:Context, databaseName:String="cotiz-b1-scoped-outbox"){
 private val db=Room.databaseBuilder(context,ScopedOutboxDb::class.java,databaseName).build()
 internal fun close(){db.close()}
 private val vault=ScopedDraftVault(context)
 private val guard=Mutex()
 private fun allowed(member:String,device:String,group:String?,action:String,p:JSONObject)=DraftPolicy.accepts(member,device,group,action,if(p.has("group_id"))p.optString("group_id") else null,(p.opt("version") as? Int),p.optJSONObject("dossier")!=null)
 suspend fun enqueue(member:String,device:String,group:String?,action:String,payload:JSONObject):String=guard.withLock{
  require(allowed(member,device,group,action,payload));val id=UUID.randomUUID().toString()
  val record=JSONObject().put("format",3).put("member",member).put("device",device).put("group",group?:JSONObject.NULL).put("action",action).put("id",id).put("payload",payload)
  vault.save(member,device,id,record.toString());try{check(db.events().enqueue(ScopedEvent(member,device,id,group,action,id,payload.optInt("version",0)))!=-1L)}catch(e:Exception){vault.clear(member,device,id);throw e};id
 }
 suspend fun pending(member:String,device:String)=db.events().pending(member,device)
 suspend fun discard(member:String,device:String,id:String)=guard.withLock{check(db.events().discard(member,device,id)==1);vault.clear(member,device,id)}
 suspend fun replay(member:String,device:String,api:CotizApi,token:String,stillActive:()->Boolean={true}):Int=replayWith(member,device,stillActive){action,payload,id->api.call(action,payload,token,id) as JSONObject}
 internal suspend fun replayWith(member:String,device:String,stillActive:()->Boolean={true},send:(String,JSONObject,String)->JSONObject):Int=guard.withLock{
  var done=0
  for(row in pending(member,device)){
   if(!stillActive()||row.state!="pending")break
   val record=vault.load(member,device,row.eventId)?.let{runCatching{JSONObject(it)}.getOrNull()}
   val payload=record?.optJSONObject("payload")
   if(record==null||payload==null||record.optInt("format")!=3||record.optString("member")!=member||record.optString("device")!=device||record.optString("id")!=row.eventId||record.optString("action")!=row.action||(if(record.isNull("group"))null else record.optString("group"))!=row.groupId||!allowed(member,device,row.groupId,row.action,payload)){db.events().resolve(member,device,row.eventId,"conflict");break}
   if(!stillActive())break
   val receipt=try{send(row.action,payload,row.eventId)}catch(e:CotizConflict){if(stillActive())db.events().resolve(member,device,row.eventId,"conflict");break}catch(e:Exception){break}
   if(!stillActive()||receipt.optString("state")!="acknowledged")break
   check(db.events().resolve(member,device,row.eventId,"acknowledged")==1);vault.clear(member,device,row.eventId);done++
  };done
 }
}
