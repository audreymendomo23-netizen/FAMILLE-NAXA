package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeBusinessWritePolicyTest{
 @Test fun exactReceipt(){val s=TreasuryScope("o","a","s","u");val id="11111111-1111-4111-8111-111111111111";val c=NativeBusinessWritePolicy.prepare("create_product",id,mapOf("p_sku" to " abc ","p_name" to "Article","p_price" to "2000"));val r=mapOf("org_id" to "o","app_id" to "a","site_id" to "s","actor" to "u","product_id" to id,"sku" to "ABC","name" to "Article","price" to 2000);assertTrue(NativeBusinessWritePolicy.accepts(s,c,r));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("actor" to "other")));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("price" to 2001)));assertEquals(6,NativeBusinessWritePolicy.sections.size)}

 @Test fun serviceReviewAndConsentReceipts(){
  val s=TreasuryScope("o","a","s","u");val id="11111111-1111-4111-8111-111111111111";val other="22222222-2222-4222-8222-222222222222"
  val base=mapOf<String,Any?>("org_id" to "o","app_id" to "a","site_id" to "s","actor" to "u","event_id" to id)
  val review=NativeBusinessWritePolicy.prepare("review_service_payment",id,mapOf("p_decision" to "record"))
  val reviewed=base+mapOf("actor" to "other","reviewer" to "u","status" to "recorded_internal","provider_verified" to false,"treasury_changed" to false)
  assertTrue(NativeBusinessWritePolicy.accepts(s,review,reviewed));assertFalse(NativeBusinessWritePolicy.accepts(s,review,reviewed+("treasury_changed" to true)));assertFalse(NativeBusinessWritePolicy.accepts(s,review,reviewed+("reviewer" to "other")))
  val consent=NativeBusinessWritePolicy.prepare("request_remote_consent",id,mapOf("p_ticket" to other,"p_consent" to "true"))
  val receipt=base+mapOf("ticket_id" to other,"scope" to "support_only","finance_access" to false,"audio_enabled" to false,"transport_available" to false,"expires_at" to "2026-12-09T16:00:00Z")
  assertTrue(NativeBusinessWritePolicy.accepts(s,consent,receipt));assertFalse(NativeBusinessWritePolicy.accepts(s,consent,receipt+("transport_available" to true)))
  val revoke=NativeBusinessWritePolicy.prepare("revoke_remote_consent",id,emptyMap())
  assertFalse(NativeBusinessWritePolicy.accepts(s,revoke,receipt));assertTrue(NativeBusinessWritePolicy.accepts(s,revoke,receipt+("revoked_at" to "2026-12-09T15:50:00Z")))
  val link=NativeBusinessWritePolicy.prepare("link_staff_member",id,mapOf("p_staff" to id,"p_member" to other));val linked=base+mapOf("staff_id" to id,"member_id" to other,"active" to true)
  assertTrue(NativeBusinessWritePolicy.accepts(s,link,linked));assertFalse(NativeBusinessWritePolicy.accepts(s,link,linked+("member_id" to id)))
  assertTrue(NativeBusinessWritePolicy.existingId("review_service_payment"));assertTrue(NativeBusinessWritePolicy.existingId("revoke_remote_consent"));assertFalse(NativeBusinessWritePolicy.existingId("link_staff_member"))
 }

}
