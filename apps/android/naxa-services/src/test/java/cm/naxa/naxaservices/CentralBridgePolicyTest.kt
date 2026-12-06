package cm.naxa.naxaservices

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CentralBridgePolicyTest {
 @Test fun acceptsOnlyTrustedOriginAndActiveLease(){
  val origin="https://media.example.invalid";val url=origin+"/security/media/fixture_video_12345678";val now=1000000L
  assertEquals(url,nsBridgePlayback(url,origin,now+120000,now).url)
  for(bad in listOf(url+"?x=1",url+"#x","http://media.example.invalid/security/media/fixture_video_12345678","https://other.invalid/security/media/fixture_video_12345678",origin+"/wrong")){
   assertTrue(runCatching{nsBridgePlayback(bad,origin,now+120000,now)}.isFailure)
  }
  assertTrue(runCatching{nsBridgePlayback(url,origin,now,now)}.isFailure)
  assertTrue(runCatching{nsBridgePlayback(url,origin,now+300001,now)}.isFailure)
 }
}
