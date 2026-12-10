package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeSupportPolicyTest{
 @Test fun lifecycle(){assertTrue(NativeSupportPolicy.permitted("open","in_progress"));assertTrue(NativeSupportPolicy.permitted("in_progress","waiting_user"));assertTrue(NativeSupportPolicy.permitted("in_progress","resolved"));assertFalse(NativeSupportPolicy.permitted("open","resolved"));assertFalse(NativeSupportPolicy.permitted("closed","in_progress"))}
 @Test fun reasonsAndNoUnknownSignals(){assertTrue(NativeAdvisoryPolicy.explain(listOf("cost_missing","profit_unconfirmed")).all{it.contains("Motif")});for(c in listOf(listOf("cost_missing"),listOf("unknown","profit_unconfirmed"),listOf("profit_unconfirmed","profit_unconfirmed"))){try{NativeAdvisoryPolicy.explain(c);fail("invalid signals accepted")}catch(e:IllegalArgumentException){}}}
}
