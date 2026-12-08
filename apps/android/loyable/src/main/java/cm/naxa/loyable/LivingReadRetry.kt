package cm.naxa.loyable

import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

// Idempotent reads only. Never replay an access denial or a mutation.
internal suspend fun <T> livingReadWithRetry(read:()->T):T {
 for(attempt in 0..1){
  try{return withContext(Dispatchers.IO){read()}}
  catch(e:CancellationException){throw e}
  catch(e:Exception){
   val transient=e is IOException || (e is AuthFailure && e.status in setOf(502,503,504))
   if(attempt==1||!transient)throw e
   delay(250)
  }
 }
 error("Unreachable read retry")
}
