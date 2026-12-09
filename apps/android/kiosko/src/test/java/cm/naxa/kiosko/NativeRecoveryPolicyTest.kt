package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeRecoveryPolicyTest{
 @Test fun scopeAndExpectedEvent(){val s=TreasuryScope("o","a","s","u");val stamp=NativeRecoveryPolicy.stamp(s);assertEquals(32,stamp.length);assertNotEquals(stamp,NativeRecoveryPolicy.stamp(s.copy(userId="other")));val c=TreasuryCommand("e","deposit","OM",1,0);assertEquals(c,NativeRecoveryPolicy.requireExpected(c,"e"));try{NativeRecoveryPolicy.requireExpected(c,"other");fail("wrong event")}catch(e:IllegalStateException){}}
}
