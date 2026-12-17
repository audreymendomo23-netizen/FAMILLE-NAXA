package cm.naxa.zipple

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ZippleOrderPushEnrollmentTest {
 @Test fun onlyExactTrustedZippleAuthEndpointMayReceiveRegistrationCredentials(){
   val auth="https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-n1"
   assertEquals("https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-order-push?action=register",ZippleOrderPushEnrollment.endpoint(auth))
   listOf(auth.replace("https:","http:"),auth.replace("supabase.co","supabase.co.example.com"),
          auth.replace("/functions",":4443/functions"),auth+"/other",auth+"?redirect=elsewhere",
          auth.replace("https://","https://x@"),"").forEach { assertNull(ZippleOrderPushEnrollment.endpoint(it)) }
 }
}
