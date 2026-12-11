package cm.naxa.campus237
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import cm.naxa.duo.offline.OutboxScope
import org.json.JSONObject
import org.json.JSONArray
import org.junit.Test
import org.junit.Assert.*
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class BookDraftVaultInstrumentedTest {
 @Test fun encryptedDraftScopeAndRemoval(){
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val scope=OutboxScope("campus237","00000000-0000-4000-8000-000000000001","00000000-0000-4000-8000-000000000002","00000000-0000-4000-8000-000000000003","00000000-0000-4000-8000-000000000004")
  val other=scope.copy(memberId="00000000-0000-4000-8000-000000000005")
  fun draft(mode:String)=JSONObject().put("yearId",scope.siteId).put("mode",mode).put("price","").put("network",false).put("items",JSONArray(listOf(BookItemCondition("damaged",true,true).json(scope.deviceId)))).put("wanted",JSONArray()).put("untrusted","do not persist")
  val vault=BookDraftVault(context);vault.clear(scope);vault.clear(other)
  try{vault.save(scope,draft("donation"));assertEquals("donation",BookDraftVault(context).load(scope)?.optString("mode"));assertEquals(true,vault.load(scope)?.getJSONArray("items")?.getJSONObject(0)?.getBoolean("missingPages"));assertFalse(vault.load(scope)?.has("untrusted")?:true);assertNull(vault.load(other));assertNull(vault.load(scope.copy(deviceId=other.memberId)));vault.clear(scope);assertNull(vault.load(scope));var now=System.currentTimeMillis();val start=now;val timed=BookDraftVault(context){now};timed.save(scope,draft("sale"));now=start+72*3600000L;assertEquals("sale",BookDraftVault(context){now}.load(scope)?.optString("mode"));now=start+7*86400000L;assertNull(timed.load(scope));now=start;assertNull(timed.load(scope));timed.save(scope,draft("sale"));now=start-1;assertNull(timed.load(scope));println("BOOK_DRAFT_72H_LOGICAL PASS retention, expiry and rollback; per-book condition and allowlisted payload")}finally{vault.clear(scope);vault.clear(other)}
 }
}