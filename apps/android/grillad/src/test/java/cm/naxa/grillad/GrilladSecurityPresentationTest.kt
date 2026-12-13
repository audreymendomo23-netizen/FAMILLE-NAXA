package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test
class GrilladSecurityPresentationTest{
 @Test fun cameraStatusNeverPretendsToBeLive(){
  assertEquals("État inconnu",grilladCameraState("unknown"))
  assertEquals("Hors ligne",grilladCameraState("offline"))
  assertFalse(grilladCameraLiveAllowed(false,true,"online"))
  assertFalse(grilladCameraLiveAllowed(true,false,"online"))
  assertFalse(grilladCameraLiveAllowed(true,true,"offline"))
  assertTrue(grilladCameraLiveAllowed(true,true,"online"))
 }
 @Test fun gridAdaptsToWindowAndFont(){
  assertEquals(1,grilladCameraColumns(319f,1f))
  assertEquals(2,grilladCameraColumns(320f,1f))
  assertEquals(1,grilladCameraColumns(600f,1.5f))
 }
}
