package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
class N1ScopeTest{
 @Test fun rejectsForeignAndExpiredSessions(){assertTrue(NativeScope.valid("LOYABLE","m","o","owner",200,100));assertFalse(NativeScope.valid("ZIPPLE","m","o","owner",200,100));assertFalse(NativeScope.valid("LOYABLE","m","o","admin",200,100));assertFalse(NativeScope.valid("LOYABLE","m","o","owner",100,100));assertFalse(NativeScope.valid("LOYABLE","","o","owner",200,100))}
 @Test fun restoreFailurePolicy(){assertTrue(SessionRestorePolicy.retryable(java.io.IOException()));assertTrue(SessionRestorePolicy.retryable(AuthFailure(503)));assertTrue(SessionRestorePolicy.retryable(AuthFailure(429)));assertFalse(SessionRestorePolicy.retryable(AuthFailure(401)));assertFalse(SessionRestorePolicy.retryable(AuthFailure(403)));assertFalse(SessionRestorePolicy.retryable(IllegalArgumentException()))}
 @Test fun pinPolicy(){assertTrue(LocalAccessPinPolicy.isValid("1234"));assertFalse(LocalAccessPinPolicy.isValid("12345"));assertFalse(LocalAccessPinPolicy.isValid("12a4"));assertEquals(30000L,LocalAccessPinPolicy.lockoutDurationMillis(5));assertEquals(60000L,LocalAccessPinPolicy.lockoutDurationMillis(10))}
}
