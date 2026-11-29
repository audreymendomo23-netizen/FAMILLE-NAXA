package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
import com.google.zxing.*
import com.google.zxing.common.HybridBinarizer
class TenantEntryTest{
 @Test fun universalLinkRoundTrip(){assertTrue(TenantEntry.isUniversal(TenantEntry.LINK));assertFalse(TenantEntry.isUniversal("https://evil.example/locataire"));assertFalse(TenantEntry.isUniversal(TenantEntry.LINK+"#tenant=secret"));val m=TenantEntry.matrix();val pixels=IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])0xff000000.toInt() else -1};assertEquals(TenantEntry.LINK,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(m.width,m.height,pixels)))).text)}
}
