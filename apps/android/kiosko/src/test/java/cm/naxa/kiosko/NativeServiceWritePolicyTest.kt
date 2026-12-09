package cm.naxa.kiosko
import org.junit.Assert.*
import org.junit.Test
class NativeServiceWritePolicyTest{
 @Test fun servicePaymentDraftAndReceipt(){
  val id="11111111-1111-4111-8111-111111111111";val s=TreasuryScope("o","a","s","u")
  val c=NativeBusinessWritePolicy.prepare("declare_service_payment",id,mapOf("p_account" to id,"p_amount" to "400","p_reference" to "","p_channel" to "cash","p_occurred" to "2026-12-09","p_next_due" to "2027-01-09","p_version" to "0"))
  val r=mapOf("org_id" to "o","app_id" to "a","site_id" to "s","actor" to "u","event_id" to id,"account_id" to id,"amount" to 400,"reference" to null,"channel" to "cash","occurred_on" to "2026-12-09","next_due" to "2027-01-09","expected_version" to 0,"status" to "needs_review","provider_verified" to false,"treasury_changed" to false)
  assertTrue(NativeBusinessWritePolicy.accepts(s,c,r));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("provider_verified" to true)));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("expected_version" to 1)))
 }
 @Test fun selfAttendanceReceipt(){val id="11111111-1111-4111-8111-111111111111";val s=TreasuryScope("o","a","s","u");val c=NativeBusinessWritePolicy.prepare("post_self_attendance",id,mapOf("p_staff" to id,"p_kind" to "in","p_version" to "2"));val r=mapOf("org_id" to "o","app_id" to "a","site_id" to "s","actor" to "u","event_id" to id,"staff_id" to id,"kind" to "in","expected_version" to 2,"result_version" to 3);assertTrue(NativeBusinessWritePolicy.accepts(s,c,r));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("actor" to "other")));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("result_version" to 4)))}
}
