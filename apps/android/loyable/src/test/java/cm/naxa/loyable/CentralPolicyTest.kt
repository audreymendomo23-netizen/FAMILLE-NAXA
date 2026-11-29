package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
class CentralPolicyTest{
 @Test fun recentVerificationOnly(){val t=1000000L;assertFalse(CentralPolicy.usable(0,t));assertFalse(CentralPolicy.usable(t,t-1));assertTrue(CentralPolicy.usable(t,t));assertTrue(CentralPolicy.usable(t,t+539999));assertFalse(CentralPolicy.usable(t,t+540000))}
}
