package cm.naxa.campus237
import org.junit.Assert.*
import org.junit.Test
class BookNativePolicyTest {
 private val a="00000000-0000-4000-8000-000000000001"
 private val b="00000000-0000-4000-8000-000000000002"
 @Test fun fourModes(){assertTrue(BookNativePolicy.canDraft("barter",0,listOf(a),listOf(b)));assertTrue(BookNativePolicy.canDraft("compensation",0,listOf(a),listOf(b)));assertTrue(BookNativePolicy.canDraft("sale",1500,listOf(a),emptyList()));assertTrue(BookNativePolicy.canDraft("donation",0,listOf(a),emptyList()))}
 @Test fun rejectsInvalid(){assertFalse(BookNativePolicy.canDraft("sale",0,listOf(a),emptyList()));assertFalse(BookNativePolicy.canDraft("sale",1,listOf(a),listOf(b)));assertFalse(BookNativePolicy.canDraft("donation",1,listOf(a),emptyList()));assertFalse(BookNativePolicy.canDraft("barter",0,listOf(a,a),listOf(b)));assertFalse(BookNativePolicy.canDraft("barter",0,listOf("bad"),listOf(b)));assertFalse(BookNativePolicy.canDraft("compensation",0,listOf(a),emptyList()))}
}