package cm.naxa.cotiz
import android.content.Context
import androidx.room.Room
import org.json.JSONObject
import java.util.UUID
internal class DraftSync(context:Context){
 private val db=Room.databaseBuilder(context,ScopedOutboxDb::class.java,"cotiz-b1-scoped-outbox").build()
 private val vault=ScopedDraftVault(context)
 suspend fun enqueue(member:String,device:String,group:String?,action:String,payload:JSONObject):String{
  require(action in setOf("group_draft","group_edit")&&member.isNotBlank()&&device.isNotBlank()&&(if(action=="group_edit") !group.isNullOrBlank()&&payload.optString("group_id")==group else group==null));val id=UUID.randomUUID().toString();vault.save(member,device,id,payload.toString());db.events().enqueue(ScopedEvent(member,device,id,group,action,id,payload.optInt("version",0)));return id
 }
 suspend fun pending(member:String,device:String)=db.events().pending(member,device)
 suspend fun replay(member:String,device:String,api:CotizApi,token:String):Int{var done=0;for(row in pending(member,device)){val body=vault.load(member,device,row.eventId)?:break;val payload=JSONObject(body);if(row.action !in setOf("group_draft","group_edit")||(row.action=="group_edit"&&(row.groupId.isNullOrBlank()||payload.optString("group_id")!=row.groupId))||(row.action=="group_draft"&&row.groupId!=null))break;val receipt=try{api.call(row.action,payload,token,row.eventId) as JSONObject}catch(e:CotizConflict){db.events().resolve(member,device,row.eventId,"conflict");break}catch(e:Exception){break};if(receipt.optString("state")!="acknowledged")break;db.events().resolve(member,device,row.eventId,"acknowledged");vault.clear(member,device,row.eventId);done++};return done}
}
