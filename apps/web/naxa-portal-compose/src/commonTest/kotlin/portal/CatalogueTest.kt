package portal
import kotlin.test.*
class CatalogueTest {
    @Test fun coverage() { assertEquals(16,products.size); assertEquals(16,products.map{it.slug}.toSet().size); assertEquals(5,ecosystems.size) }
    @Test fun agriculture() { assertEquals("AGRICOLTE",catalogue("agricolte").single().name); assertEquals("agricolte",catalogue(ecosystem="AgriTech").single().slug) }
    @Test fun unknown() { assertTrue(catalogue("non-existent-product").isEmpty()) }
}
