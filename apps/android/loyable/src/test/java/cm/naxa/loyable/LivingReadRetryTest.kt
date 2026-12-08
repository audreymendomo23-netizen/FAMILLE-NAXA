package cm.naxa.loyable

import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LivingReadRetryTest {
 @Test fun retryTransientReadOnlyOnce()=runBlocking {
  var calls=0
  assertEquals("snapshot",livingReadWithRetry{calls++;if(calls==1)throw IOException("fixture");"snapshot"})
  assertEquals(2,calls)
 }
 @Test fun noRetryOnAccessDenialOrRateLimit()=runBlocking {
  for(status in listOf(401,403,429)){
   var calls=0
   val failure=runCatching{livingReadWithRetry<String>{calls++;throw AuthFailure(status)}}.exceptionOrNull()
   assertTrue(failure is AuthFailure)
   assertEquals(status,(failure as AuthFailure).status)
   assertEquals(1,calls)
  }
 }
 @Test fun serviceFailureIsBounded()=runBlocking {
  var calls=0
  val failure=runCatching{livingReadWithRetry<String>{calls++;throw AuthFailure(503)}}.exceptionOrNull()
  assertTrue(failure is AuthFailure)
  assertEquals(2,calls)
 }
}
