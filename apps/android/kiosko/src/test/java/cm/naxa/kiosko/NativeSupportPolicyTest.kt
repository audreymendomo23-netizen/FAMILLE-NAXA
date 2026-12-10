package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeSupportPolicyTest{
 @Test fun lifecycle(){assertTrue(NativeSupportPolicy.permitted("open","in_progress"));assertTrue(NativeSupportPolicy.permitted("in_progress","waiting_user"));assertTrue(NativeSupportPolicy.permitted("in_progress","resolved"));assertFalse(NativeSupportPolicy.permitted("open","resolved"));assertFalse(NativeSupportPolicy.permitted("closed","in_progress"))}
 @Test fun reasonsAndNoUnknownSignals(){assertTrue(NativeAdvisoryPolicy.explain(listOf("cost_missing","profit_unconfirmed")).all{it.contains("Motif")});for(c in listOf(listOf("cost_missing"),listOf("unknown","profit_unconfirmed"),listOf("profit_unconfirmed","profit_unconfirmed"))){try{NativeAdvisoryPolicy.explain(c);fail("invalid signals accepted")}catch(e:IllegalArgumentException){}}}
 @Test fun textAttachmentsBoundedAndInert(){val id="11111111-1111-4111-8111-000000000001";val c=NativeSupportMessage(id,id,"Diagnostic","trace.txt","test");assertTrue(NativeSupportMessagePolicy.valid(c));assertFalse(NativeSupportMessagePolicy.valid(c.copy(name="../trace.txt")));assertFalse(NativeSupportMessagePolicy.valid(c.copy(name="trace.html")));assertFalse(NativeSupportMessagePolicy.valid(c.copy(attachment="é".repeat(2049))));assertTrue(NativeSupportMessagePolicy.validRow(NativeSupportRow(id,"agent","Réponse","trace.txt",4)));assertFalse(NativeSupportMessagePolicy.validRow(NativeSupportRow(id,"agent","Réponse","trace.txt",4097)))}
}
