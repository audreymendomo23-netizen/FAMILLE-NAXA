package cm.naxa.cotiz
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import java.util.UUID
class B1NativeRoomLiveTest {
 @Test fun persistedDraftsReplayThroughRealTlsAndSql()=runBlocking{
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val api=CotizApi(BuildConfig.COTIZ_B1_ENDPOINT)
  val device=UUID.randomUUID().toString()
  val login=api.call("login",JSONObject().put("phone","+237000000202").put("password","Cotiz-fixture-only-123!").put("device_id",device).put("device_label","Fixture Room")) as JSONObject
  val token=login.getString("access_token");val profile=(api.call("me",token=token) as JSONObject).getJSONObject("profile");assertTrue(profile.getBoolean("verified"));val member=profile.getString("id")
  val name="cotiz-native-live-room-"+UUID.randomUUID();var sync=DraftSync(context,name)
  try{
   val draft=sync.enqueue(member,device,null,"group_draft",JSONObject().put("name","Fixture Room Draft"))
   sync.close();sync=DraftSync(context,name);assertEquals(draft,sync.pending(member,device).single().eventId)
   assertEquals(0,sync.replay(member,device,CotizApi("https://127.0.0.1:4444/gateway"),token));assertEquals(draft,sync.pending(member,device).single().eventId)
   assertTrue(sync.pending("foreign-member",device).isEmpty());assertTrue(sync.pending(member,"foreign-device").isEmpty())
   var committed=false
   assertEquals(0,sync.replayWith(member,device){action,payload,requestId->val receipt=api.call(action,payload,token,requestId) as JSONObject;committed=receipt.optString("state")=="acknowledged";throw java.io.IOException("synthetic lost acknowledgment after real commit")})
   assertTrue(committed);assertEquals(draft,sync.pending(member,device).single().eventId)
   var active=true
   assertEquals(0,sync.replayWith(member,device,{active}){action,payload,requestId->val receipt=api.call(action,payload,token,requestId) as JSONObject;active=false;receipt})
   assertEquals(draft,sync.pending(member,device).single().eventId)
   assertEquals(1,sync.replay(member,device,api,token));assertTrue(sync.pending(member,device).isEmpty())
   val rows=(api.call("me",token=token) as JSONObject).getJSONArray("groups");val group=(0 until rows.length()).map{rows.getJSONObject(it)}.single{it.getJSONObject("dossier").optString("name")=="Fixture Room Draft"};val id=group.getString("id")
   api.call("group_edit",JSONObject().put("group_id",id).put("version",1).put("dossier",JSONObject().put("name","Fixture server version")),token)
   val stale=sync.enqueue(member,device,id,"group_edit",JSONObject().put("group_id",id).put("version",1).put("dossier",JSONObject().put("name","Stale draft")))
   assertEquals(0,sync.replay(member,device,api,token));assertEquals("conflict",sync.pending(member,device).single().state);assertEquals(stale,sync.pending(member,device).single().eventId)
   sync.discard(member,device,stale);assertTrue(sync.pending(member,device).isEmpty())
   val fresh=(api.call("me",token=token) as JSONObject).getJSONArray("groups");val updated=(0 until fresh.length()).map{fresh.getJSONObject(it)}.single{it.getString("id")==id};assertEquals(2,updated.getInt("version"));assertEquals("Fixture server version",updated.getJSONObject("dossier").getString("name"))
   val secondDevice=UUID.randomUUID().toString()
   val second=api.call("login",JSONObject().put("phone","+237000000202").put("password","Cotiz-fixture-only-123!").put("device_id",secondDevice),token="") as JSONObject
   val secondToken=second.getString("access_token");val sessions=api.call("devices",token=secondToken) as org.json.JSONArray
   val sid=(0 until sessions.length()).map{sessions.getJSONObject(it)}.single{it.optBoolean("current")}.getString("id")
   val revoked=sync.enqueue(member,secondDevice,null,"group_draft",JSONObject().put("name","Fixture forbidden revoked draft"))
   api.call("device_revoke",JSONObject().put("id",sid),token)
   assertEquals(0,sync.replay(member,secondDevice,api,secondToken));assertEquals(revoked,sync.pending(member,secondDevice).single().eventId)
   sync.discard(member,secondDevice,revoked)
   assertTrue(sync.pending(member,secondDevice).isEmpty())
  }finally{sync.close();context.deleteDatabase(name);api.call("logout",token=token)}
 }
}
