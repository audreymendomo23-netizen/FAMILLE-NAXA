package cm.naxa.cotiz
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import java.util.UUID
class B1NativeSecurityStorageTest {
 private val context get()=InstrumentationRegistry.getInstrumentation().targetContext
 @Test fun pinGateIsScopedSingleUseAndLocksAfterFailures(){
  val member=UUID.randomUUID().toString();val other=UUID.randomUUID().toString()
  val s=LocalSecurity(context);s.forget();s.enroll(member,"4826",4);s.remember(member,"fixture-refresh-token")
  assertNull(s.rememberedAfterGate(member));assertFalse(s.verify(other,"4826",2,60000));assertNull(s.rememberedAfterGate(other))
  assertTrue(s.verify(member,"4826",2,60000));assertEquals(member to "fixture-refresh-token",s.rememberedAfterGate(member));assertNull(s.rememberedAfterGate(member))
  assertTrue(s.verify(member,"4826",2,60000));assertNull(s.rememberedAfterGate(other));assertNull(s.rememberedAfterGate(member))
  assertTrue(s.verify(member,"4826",2,60000));val restarted=LocalSecurity(context);assertNull(restarted.rememberedAfterGate(member))
  assertFalse(restarted.verify(member,"0000",2,60000));assertFalse(restarted.verify(member,"0000",2,60000));assertFalse(restarted.unlocked(member));assertFalse(restarted.verify(member,"4826",2,60000));assertNull(restarted.beginBiometric(member));assertFalse(restarted.completeBiometric(member,null));assertNull(restarted.rememberedAfterGate(member));restarted.forget();assertNull(restarted.rememberedMember())
 }
 @Test fun aesGcmVaultRejectsForeignScopeAndTampering(){
  val m=UUID.randomUUID().toString();val d=UUID.randomUUID().toString();val id=UUID.randomUUID().toString();val v=ScopedDraftVault(context)
  v.save(m,d,id,"fixture-secret");assertEquals("fixture-secret",v.load(m,d,id));assertNull(v.load(m+"x",d,id));assertNull(v.load(m,d+"x",id))
  val prefs=context.getSharedPreferences("cotiz_b1_drafts",0);val key="cotiz:$m:$d:$id";val original=prefs.getString(key,null)!!
  val bytes=android.util.Base64.decode(original,android.util.Base64.NO_WRAP);bytes[bytes.lastIndex]=(bytes.last().toInt() xor 1).toByte();prefs.edit().putString(key,android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP)).commit()
  assertNull(v.load(m,d,id));v.clear(m,d,id);assertNull(v.load(m,d,id))
 }
 @Test fun roomPersistenceScopeConflictAndAcknowledgement()=runBlocking {
  val db="cotiz-b1-fixture-"+UUID.randomUUID();val m=UUID.randomUUID().toString();val d=UUID.randomUUID().toString()
  var s=DraftSync(context,db)
  try{
   val id=s.enqueue(m,d,null,"group_draft",JSONObject().put("name","fixture"));val second=s.enqueue(m,d,null,"group_draft",JSONObject().put("name","second"))
   assertEquals(2,s.pending(m,d).size);assertTrue(s.pending(m+"x",d).isEmpty());assertTrue(s.pending(m,d+"x").isEmpty())
   assertTrue(runCatching{s.enqueue(m,d,null,"invite_accept",JSONObject())}.isFailure)
   s.close();s=DraftSync(context,db);assertEquals(2,s.pending(m,d).size)
   assertEquals(0,s.replayWith(m,d){_,_,_->throw java.io.IOException("offline")});assertEquals(2,s.pending(m,d).size)
   val first=s.pending(m,d).first().eventId;var calls=0
   assertEquals(0,s.replayWith(m,d){_,_,request->calls++;assertEquals(first,request);throw CotizConflict()});assertEquals(1,calls);assertEquals("conflict",s.pending(m,d).first().state)
   assertEquals(0,s.replayWith(m,d){_,_,_->throw AssertionError("conflict must block")})
   assertTrue(runCatching{s.discard(m+"x",d,first)}.isFailure);s.discard(m,d,first)
   val remaining=if(first==id)second else id
   assertEquals(1,s.replayWith(m,d){action,payload,request->assertEquals("group_draft",action);assertEquals(remaining,request);assertTrue(payload.has("name"));JSONObject().put("state","acknowledged")})
   assertTrue(s.pending(m,d).isEmpty());assertNull(ScopedDraftVault(context).load(m,d,remaining))
  }finally{s.close();context.deleteDatabase(db)}
 }
}
