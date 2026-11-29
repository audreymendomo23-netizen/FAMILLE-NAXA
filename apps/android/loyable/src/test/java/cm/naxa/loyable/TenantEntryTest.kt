package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
import com.google.zxing.*
import com.google.zxing.common.HybridBinarizer
class TenantEntryTest{
 @Test fun privateLinkRoundTrip(){val token="a".repeat(64);assertEquals(token,TenantEntry.parse(TenantEntry.link(token)));assertEquals(token,TenantEntry.parse(token));assertNull(TenantEntry.parse("https://evil.example/#tenant="+token));assertNull(TenantEntry.parse("https://loyable.naxa.cm/?token="+token));val m=TenantEntry.matrix(token);val pixels=IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])0xff000000.toInt() else -1};val source=RGBLuminanceSource(m.width,m.height,pixels);assertEquals(TenantEntry.link(token),MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(source))).text)}
}
