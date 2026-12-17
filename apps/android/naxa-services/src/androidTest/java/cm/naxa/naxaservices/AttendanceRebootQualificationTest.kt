package cm.naxa.naxaservices

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AttendanceRebootQualificationTest {
 @Test fun preserveEncryptedJournalAcrossActualReboot() {
  val c=ApplicationProvider.getApplicationContext<Context>()
  val phase=InstrumentationRegistry.getArguments().getString("nsRebootPhase") ?: "single"
  val id="d5b25fae-716b-497a-93db-32633e0e5ef3"
  val j=AttendanceProofJournal(c,"qa-reboot-org","qa-reboot-member","qa-reboot-device","qa-reboot-site","qa-reboot-post")
  fun create(){
   assertNull(j.read())
   j.save(JSONObject().put("id",id).put("occurred_ms",System.currentTimeMillis())
    .put("event","staff_clock_in").put("stage",JSONObject().put("latitude",4.05))
    .put("jpeg","synthetic-reboot-fixture"))
  }
  fun checkPayload(p:JSONObject){
   assertEquals(id,p.getString("id"))
   assertEquals("staff_clock_in",p.getString("event"))
   assertEquals(4.05,p.getJSONObject("stage").getDouble("latitude"),0.0)
   assertEquals("synthetic-reboot-fixture",p.getString("jpeg"))
   assertNull(AttendanceProofJournal(c,"qa-reboot-org","foreign","qa-reboot-device","qa-reboot-site","qa-reboot-post").read())
  }
  when(phase){
   "prepare" -> {create();val p=j.read()!!;checkPayload(p);assertTrue(j.replayable(p));assertEquals(j.boot(),p.getInt("boot"))}
   "verify" -> {
    val p=j.read()!!
    try {
     checkPayload(p)
     assertTrue("OS must actually have rebooted",j.boot()>p.getInt("boot"))
     assertFalse("No retroactive validation after reboot",j.replayable(p))
     assertNull(AttendanceProofJournal(c,"qa-reboot-org","qa-reboot-member","qa-reboot-device","foreign-site","qa-reboot-post").read())
     assertNull(AttendanceProofJournal(c,"qa-reboot-org","qa-reboot-member","qa-reboot-device","qa-reboot-site","foreign-post").read())
     // An unconfirmed capture must not disappear behind a newer one after reboot.
     val overwrite=runCatching { j.save(JSONObject(p.toString()).put("id","9592e671-410d-44fe-a42e-8e45443ac583")) }.exceptionOrNull()
     assertTrue(overwrite is IllegalStateException)
     assertEquals("ATTENDANCE_PENDING_EXISTS",overwrite?.message)
     assertEquals(id,j.read()!!.getString("id"))
    } finally{j.remove(id)}
    assertNull(j.read())
    // A fresh capture on the new boot is permitted locally; this is not server time/session evidence.
    val freshId="03e45512-a2a8-4e2c-b625-429cc783260d"
    j.save(JSONObject().put("id",freshId).put("occurred_ms",System.currentTimeMillis())
      .put("event","staff_clock_in").put("stage",JSONObject().put("latitude",4.05))
      .put("jpeg","synthetic-fresh-boot-fixture"))
    try {
      val fresh=j.read()!!
      assertEquals(freshId,fresh.getString("id"))
      assertEquals(j.boot(),fresh.getInt("boot"))
      assertTrue("Fresh capture is locally replayable on current boot",j.replayable(fresh))
    } finally {j.remove(freshId)}
    assertNull(j.read())
   }
   "single" -> {
    create()
    try {val p=j.read()!!;checkPayload(p);assertTrue(j.replayable(p))}
    finally{j.remove(id)}
    assertNull(j.read())
   }
   else -> fail("Unknown reboot qualification phase")
  }
 }
}
