package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeAgriculturalSearchTest {
 @Test fun localSearchUsesAccentsAndAbstains(){assertTrue(NativeAgriculturalSearch.search("Élevage de poulets").any{it.topic=="animal"});assertTrue(NativeAgriculturalSearch.search("pluie et semis").any{it.topic=="climate"});assertTrue(NativeAgriculturalSearch.search("xyz abc").isEmpty());assertTrue(NativeAgriculturalSearch.search("x".repeat(501)).isEmpty())}
}
