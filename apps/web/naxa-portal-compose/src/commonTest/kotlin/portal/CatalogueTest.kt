package portal
import kotlin.test.*
class CatalogueTest {
    @Test fun coverage() { assertEquals(16,products.size); assertEquals(16,products.map{it.slug}.toSet().size); assertEquals(5,ecosystems.size) }
    @Test fun agriculture() { assertEquals("AGRICOLTE",catalogue("agricolte").single().name); assertEquals("agricolte",catalogue(ecosystem="AgriTech").single().slug) }
    @Test fun ecosystemClassification() {
        assertEquals(setOf("naxa", "grillad", "bootik", "zipple", "loyable"), catalogue(ecosystem="ERP").map { it.slug }.toSet())
        assertEquals(setOf("naxa-security", "naxa-hotel", "naxa-services", "naxa360", "widemeet", "my-naxa"), catalogue(ecosystem="Business").map { it.slug }.toSet())
    }
    @Test fun routeInventory() {
        assertTrue(pages.size >= 204)
        assertTrue(pages.keys.containsAll(listOf("/", "/en/", "/ar/", "/solutions/agricolte/", "/en/solutions/agricolte/", "/ar/solutions/agricolte/")))
        assertEquals("/en/solutions/agricolte/", localized("/solutions/agricolte/", "en"))
        assertEquals("/solutions/agricolte/", normalizedRoute("/solutions/agricolte"))
        assertEquals("/en/solutions/agricolte/", normalizedRoute("/en/solutions/agricolte?ref=preview"))
        assertEquals("/ar/", localized("/en/", "ar"))
        assertTrue(normalizedRoute("/not-a-route/").endsWith("404.html"))
    }
    @Test fun unknown() { assertTrue(catalogue("non-existent-product").isEmpty()) }
}
