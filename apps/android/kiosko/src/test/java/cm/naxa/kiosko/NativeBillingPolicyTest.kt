package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeBillingPolicyTest{
 private fun u(n:Int)="11111111-1111-4111-8111-"+n.toString().padStart(12,'0')
 private val s=NativeBillingScope(u(1),u(2),u(4))
 @Test fun stableWebVectorAndRestart(){
  val c=NativeBillingPolicy.prepare(s,u(11),"OM"," synth-claim-001 ",2000)
  assertEquals("037e5d20-7d87-80d8-96e4-6f4ceb135f41",c.id)
  assertEquals(c,NativeBillingPolicy.prepare(s,u(11),"OM","SYNTH-CLAIM-001",2000))
  assertNotEquals(c.id,NativeBillingPolicy.prepare(s,u(11),"OM",c.reference,2001).id)
  assertNotEquals(c.id,NativeBillingPolicy.prepare(s.copy(userId=u(9)),u(11),"OM",c.reference,2000).id)
  assertThrows(IllegalArgumentException::class.java){NativeBillingPolicy.prepare(s,u(11),"OM","123456789012",2000)}
 }
 @Test fun receiptDoesNotActivate(){
  val c=NativeBillingPolicy.prepare(s,u(11),"OM","SYNTH-CLAIM-001",2000)
  val r=mapOf<String,Any?>("org_id" to s.orgId,"app_id" to s.appId,"actor" to s.userId,"event_id" to c.id,"intent_id" to c.intentId,"provider" to c.provider,"reference" to c.reference,"amount" to 2000,"status" to "pending_manual_review","amount_matches" to true,"subscription_activated" to false)
  assertTrue(NativeBillingPolicy.accepts(s,c,r));assertFalse(NativeBillingPolicy.accepts(s,c,r+("subscription_activated" to true)));assertFalse(NativeBillingPolicy.accepts(s,c,r+("actor" to u(9))))
  val a=r+mapOf("claim_id" to c.id,"status" to "canonical_match_acknowledged","central_payment_mutated" to false)
  assertTrue(NativeBillingPolicy.acceptsAcknowledgement(s,c.id,a));assertFalse(NativeBillingPolicy.acceptsAcknowledgement(s,c.id,a+("central_payment_mutated" to true)))
 }
}
