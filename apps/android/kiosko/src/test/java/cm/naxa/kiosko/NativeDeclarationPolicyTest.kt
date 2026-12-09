package cm.naxa.kiosko
import org.junit.Assert.*
import org.junit.Test
class NativeDeclarationPolicyTest {
 @Test fun draftAndReceipt(){val id="11111111-1111-4111-8111-111111111111";val s=TreasuryScope("o","a","s","u");val p=mapOf("p_network" to "OM","p_kind" to "deposit","p_amount" to "200","p_reference" to "","p_observed" to "4800","p_occurred" to "2026-12-09T10:00:00+01:00");val c=NativeBusinessWritePolicy.prepare("declare_operation",id,p);val r=mapOf("org_id" to "o","app_id" to "a","site_id" to "s","actor" to "u","event_id" to id,"network" to "OM","kind" to "deposit","amount" to 200,"reference" to null,"observed_after" to 4800,"occurred_at" to "2026-12-09T09:00:00Z","operator_verified" to false,"source" to "manual_declaration","status" to "needs_review");assertTrue(NativeBusinessWritePolicy.accepts(s,c,r));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("operator_verified" to true)));try{NativeBusinessWritePolicy.prepare("declare_operation",id,p+("p_reference" to "1234567890"));fail("numeric secret") }catch(_:IllegalArgumentException){}}
}
