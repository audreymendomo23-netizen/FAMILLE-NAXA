package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
import com.google.zxing.*
import com.google.zxing.common.HybridBinarizer
class TenantEntryTest{
 @Test fun landlordLinkRoundTrip(){val code="12345678-1234-1234-1234-123456789abc";val link=TenantEntry.landlordLink(code);assertTrue(TenantEntry.isEntry(link));assertEquals(code,TenantEntry.landlordCode(link));assertFalse(TenantEntry.isEntry(link+"&other=1"));val m=TenantEntry.matrix(link);val pixels=IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])0xff000000.toInt() else -1};assertEquals(link,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(m.width,m.height,pixels)))).text)}
 @Test fun universalLinkRoundTrip(){assertTrue(TenantEntry.isUniversal(TenantEntry.LINK));assertFalse(TenantEntry.isUniversal("https://evil.example/locataire"));assertFalse(TenantEntry.isUniversal(TenantEntry.LINK+"#tenant=secret"));val m=TenantEntry.matrix();val pixels=IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])0xff000000.toInt() else -1};assertEquals(TenantEntry.LINK,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(m.width,m.height,pixels)))).text)}
}
