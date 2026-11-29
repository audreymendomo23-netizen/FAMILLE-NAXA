package cm.naxa.loyable
import org.junit.Assert.*
import org.junit.Test
class N1BiometricPolicyTest {
 @Test fun onlySameLiveOptedInSession(){assertTrue(LocalBiometricPolicy.allowed(true,true,true,true,200,100));assertFalse(LocalBiometricPolicy.allowed(false,true,true,true,200,100));assertFalse(LocalBiometricPolicy.allowed(true,false,true,true,200,100));assertFalse(LocalBiometricPolicy.allowed(true,true,false,true,200,100));assertFalse(LocalBiometricPolicy.allowed(true,true,true,false,200,100));assertFalse(LocalBiometricPolicy.allowed(true,true,true,true,100,100))}
}
