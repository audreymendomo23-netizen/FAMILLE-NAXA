package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test
class GrilladVisualReceptionTest{
 @Test fun timestampIsHumanAndInDouala(){
  assertEquals("13/12/2026 · 15:42",grilladDisplayTimestamp("2026-12-13T14:42:35.751413+00:00"))
  assertEquals("14/12/2026 · 00:30",grilladDisplayTimestamp("2026-12-13T23:30:00Z"))
  assertEquals("—",grilladDisplayTimestamp("null"))
  assertEquals("—",grilladDisplayTimestamp(""))
 }
 @Test fun photoHeightProtectsAccessToForm(){
  assertEquals(240,grilladAccessPhotoHeight(800,1f,false))
  assertEquals(104,grilladAccessPhotoHeight(800,1.5f,false))
  assertEquals(72,grilladAccessPhotoHeight(400,1f,true))
  assertEquals(77,grilladAccessPhotoHeight(550,1f,false))
  assertEquals(280,grilladAccessPhotoHeight(1200,1f,false))
 }
}
