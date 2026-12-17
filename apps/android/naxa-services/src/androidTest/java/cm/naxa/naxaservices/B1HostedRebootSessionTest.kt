package cm.naxa.naxaservices

import android.content.Context
import android.util.Base64
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import cm.naxa.naxaservices.auth.AuthApi
import cm.naxa.naxaservices.auth.AuthSession
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.UUID

/** Real hosted Auth over TLS; no attendance write or production schema change. */
@RunWith(AndroidJUnit4::class)
class B1HostedRebootSessionTest {
 @Test fun authenticatedRecoveryAfterBoot()=runBlocking<Unit> {
  // The ordinary connectedDebugAndroidTest suite has no hosted credentials
  // and must never attempt a hosted login. Dedicated phases are still fail-closed.
  val phase=InstrumentationRegistry.getArguments().getString("nsPhase")
  org.junit.Assume.assumeTrue("Dedicated hosted reboot recipe only",phase!=null)
  check(phase=="prepare"||phase=="verify")
  val context=ApplicationProvider.getApplicationContext<Context>()
  check(BuildConfig.AUTH_FUNCTION_URL=="https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/naxa-services-auth")
  val input=File(context.filesDir,"ns-b1-input.json")
  val meta=File(context.noBackupFilesDir,"ns-b1-reboot-meta.json")
  val proof=File(context.filesDir,"ns-b1-proof.txt")
  check(!proof.exists())
  val credentials=try{JSONObject(input.readText())}finally{input.delete()}
  val api=AuthApi(context)
  fun claims(s:AuthSession)=JSONObject(String(Base64.decode(s.accessToken.split(".")[1],Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING),Charsets.UTF_8))
  suspend fun fresh():AuthSession {
   val s=api.login(credentials.getString("login"),credentials.getString("password"),false)
   check(!s.requirePasswordChange&&s.account.roleCode=="promoter"&&s.account.activeSiteIds.isNotEmpty())
   val jwt=claims(s)
   val now=System.currentTimeMillis()
   check(jwt.getString("session_id").isNotBlank()&&kotlin.math.abs(now-jwt.getLong("iat")*1000)<=120000&&jwt.getLong("exp")*1000>now)
   // Auth gateway verifies this exact JWT and its live device session.
   api.subscriptionAccess(s.accessToken)
   return s
  }
  val session=fresh()
  val a=session.account
  val site=a.activeSiteIds.first()
  val j=AttendanceProofJournal(context,a.organizationId,a.memberId,session.deviceId,site,null)
  val jwt=claims(session)
  if(phase=="prepare"){
   check(!meta.exists()&&j.read()==null)
   val id=UUID.randomUUID().toString()
   j.save(JSONObject().put("id",id).put("occurred_ms",System.currentTimeMillis()).put("event","staff_clock_in").put("stage",JSONObject().put("latitude",4.05)).put("jpeg","synthetic-no-upload"))
   check(j.replayable(j.read()!!))
   meta.writeText(JSONObject().put("boot",j.boot()).put("id",id).put("member",a.memberId).put("org",a.organizationId).put("device",session.deviceId).put("site",site).put("session_id",jwt.getString("session_id")).put("iat",jwt.getLong("iat")).toString())
   proof.writeText("B1_HOSTED_PREBOOT_NATIVE_AUTH_PASS")
  }else if(phase=="verify"){
   try {
    val old=JSONObject(meta.readText())
    check(j.boot()>old.getInt("boot")&&a.memberId==old.getString("member")&&a.organizationId==old.getString("org")&&session.deviceId==old.getString("device")&&site==old.getString("site"))
    check(jwt.getString("session_id")!=old.getString("session_id")&&jwt.getLong("iat")>=old.getLong("iat"))
    val previous=j.read()!!
    check(previous.getString("id")==old.getString("id")&&!j.replayable(previous))
    // Use only read-only queries. An unrelated site filter must not broaden the scope.
    val org=UUID.fromString(a.organizationId)
    val actualSite=UUID.fromString(site)
    val otherSite=UUID.randomUUID()
    val authorized=JSONArray(StaffRosterApi.call(session,
       "ns_workstations?select=id,site_id&org_id=eq.$org&site_id=eq.$actualSite&limit=10"))
    for(i in 0 until authorized.length())check(authorized.getJSONObject(i).getString("site_id")==site)
    val unrelated=JSONArray(StaffRosterApi.call(session,
       "ns_workstations?select=id,site_id&org_id=eq.$org&site_id=eq.$otherSite&limit=10"))
    check(unrelated.length()==0)
    android.util.Log.i("NaxaServicesB1","POSTBOOT_WORKSTATION_READ_FILTER_PASS")
    j.remove(old.getString("id"))
    val id=UUID.randomUUID().toString()
    j.save(JSONObject().put("id",id).put("occurred_ms",System.currentTimeMillis()).put("event","staff_clock_in").put("stage",JSONObject().put("latitude",4.05)).put("jpeg","synthetic-no-upload"))
    try{check(j.replayable(j.read()!!))}finally{j.remove(id)}
   }finally{meta.delete();api.logout(session.accessToken)}
   proof.writeText("B1_HOSTED_POSTBOOT_NEW_SERVER_SESSION_LOCAL_CAPTURE_PASS_NO_ATTENDANCE_WRITE")
  }else error("Unexpected phase")
 }
}
