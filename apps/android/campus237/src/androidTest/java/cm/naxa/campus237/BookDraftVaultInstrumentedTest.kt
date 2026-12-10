package cm.naxa.campus237
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import cm.naxa.duo.offline.OutboxScope
import org.json.JSONObject
import org.junit.Test
import org.junit.Assert.*
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class BookDraftVaultInstrumentedTest {
 @Test fun encryptedDraftScopeAndRemoval(){
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val scope=OutboxScope("campus237","00000000-0000-4000-8000-000000000001","00000000-0000-4000-8000-000000000002","00000000-0000-4000-8000-000000000003","00000000-0000-4000-8000-000000000004")
  val other=scope.copy(memberId="00000000-0000-4000-8000-000000000005")
  val vault=BookDraftVault(context);vault.clear(scope);vault.clear(other)
  try{vault.save(scope,JSONObject().put("mode","donation"));assertEquals("donation",BookDraftVault(context).load(scope)?.optString("mode"));assertNull(vault.load(other));assertNull(vault.load(scope.copy(deviceId=other.memberId)));vault.clear(scope);assertNull(vault.load(scope))}finally{vault.clear(scope);vault.clear(other)}
 }
}