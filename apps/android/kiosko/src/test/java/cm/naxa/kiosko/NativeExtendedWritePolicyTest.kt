package cm.naxa.kiosko
import org.junit.Assert.*
import org.junit.Test
class NativeExtendedWritePolicyTest {
 @Test fun creditAndConsent(){val id="11111111-1111-4111-8111-111111111111";val s=TreasuryScope("o","a","s","u");val c=NativeBusinessWritePolicy.prepare("post_credit",id,mapOf("p_customer" to id,"p_kind" to "credit","p_amount" to "100","p_reference" to "ref","p_version" to "2"));val r=mapOf("org_id" to "o","app_id" to "a","site_id" to "s","actor" to "u","event_id" to id,"customer_id" to id,"kind" to "credit","amount" to 100,"reference" to "ref","expected_version" to 2,"result_version" to 3,"status" to "declared");assertTrue(NativeBusinessWritePolicy.accepts(s,c,r));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("result_version" to 4)));assertEquals(false,NativeBusinessWritePolicy.prepare("record_loyalty_consent",id,mapOf("p_customer" to id,"p_rule" to id,"p_consent" to "false")).fields["p_consent"])}
}
