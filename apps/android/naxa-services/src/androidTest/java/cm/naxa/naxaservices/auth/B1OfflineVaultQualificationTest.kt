package cm.naxa.naxaservices.auth

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.util.Base64
import java.util.UUID

/** Disposable emulator only. Real encrypted vault, synthetic entitlements and tokens. */
@RunWith(AndroidJUnit4::class)
class B1OfflineVaultQualificationTest {
 @Test fun encryptedGrantInvalidationAndSubordinateDenial()=runBlocking<Unit>{
  val context=ApplicationProvider.getApplicationContext<Context>()
  val vault=SessionVault(context)
  val now=System.currentTimeMillis()/1000
  val sid=UUID.randomUUID().toString()
  val claims=JSONObject().put("iat",now).put("exp",now+7200).put("session_id",sid)
  val token="fixture."+Base64.getUrlEncoder().withoutPadding().encodeToString(claims.toString().toByteArray(Charsets.UTF_8))+".fixture"
  val account=AuthAccount("qa-owner","QA","promoter","qa-org","QA","solo","fr",listOf("qa-site"),emptyList(),"pressing",setOf("terms:2026-11-v1","privacy:2026-11-v1"),true,true)
  val owner=AuthSession(token,"qa-refresh",7200,false,account,"qa-device")
  val access=JSONObject().put("state","active").put("paid_access",true).put("erp_access",true).put("period_end_exclusive","2099-01-01")
  vault.clear()
  try{
   vault.save(owner)
   val binding=vault.binding()!!
   vault.saveOfflineSnapshot(owner,access,binding)
   assertNotNull("Eligible owner may recover the encrypted snapshot",vault.loadOfflineSnapshot())
   assertTrue(vault.invalidateOfflineSnapshot(binding))
   assertNull(vault.loadOfflineSnapshot())
   vault.saveOfflineSnapshot(owner,access,binding)
   assertNotNull(vault.loadOfflineSnapshot())
   val failure=runCatching{vault.refreshRemembered(binding){throw AuthApiException("QA denied",401)}}.exceptionOrNull()
   assertTrue(failure is AuthApiException)
   assertNull("Authoritative revocation clears the remembered grant",vault.loadOfflineSnapshot())
   assertNull(vault.loadRefreshToken())
   val staff=owner.copy(account=account.copy(memberId="qa-staff",roleCode="receptionist"))
   vault.save(staff)
   val staffBinding=vault.binding()!!
   assertFalse(vault.invalidateOfflineSnapshot(binding))
   vault.saveOfflineSnapshot(staff,access,staffBinding)
   assertNull("Subordinate must not restore owner offline access",vault.loadOfflineSnapshot())
   println("B1_ANDROID_REAL_KEYSTORE_OFFLINE_GRANT_INVALIDATION_PASS_FIXTURE_ONLY")
  }finally{vault.clear()}
 }
}
