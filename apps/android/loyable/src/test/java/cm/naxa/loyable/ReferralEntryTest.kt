package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
import com.google.zxing.*
import com.google.zxing.common.HybridBinarizer
class ReferralEntryTest{
 @Test fun qrRoundTrip(){val c="LYR-0123456789ABCDEF01234567";val link=ReferralEntry.link(c);assertEquals(c,ReferralEntry.parse(link));assertNull(ReferralEntry.parse(link+"&x=1"));assertNull(ReferralEntry.parse("https://evil.example/parrainage?ref="+c));val m=ReferralEntry.matrix(c);val pixels=IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])0xff000000.toInt() else -1};assertEquals(link,MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(m.width,m.height,pixels)))).text)}
}
