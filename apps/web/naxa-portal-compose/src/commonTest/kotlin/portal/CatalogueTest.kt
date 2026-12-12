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
    @Test fun commercialGuards() {
        assertEquals(14,previewRoles.size)
        assertEquals(11,tariffs.size)
        assertEquals(5,knownWebEntries.size)
        assertEquals(7000,estimate(setOf("zipple","grillad"),mapOf("zipple" to "ACCESS","grillad" to "ACCÈS"),false).total)
        assertNull(estimate(setOf("agricolte"),emptyMap(),false).total)
        assertNull(estimate(setOf("naxa-hotel","naxa-security"),mapOf("naxa-security" to "Essentiel"),true).total)
        assertTrue(estimate(setOf("naxa-hotel","naxa-security"),emptyMap(),false).overlap)
    }
    @Test fun productAccessConsistency() {
        assertTrue(knownWebEntries.keys.all{slug->products.any{it.slug==slug}})
        assertTrue(tariffs.all{plan->products.any{it.slug==plan.slug} && plan.monthly>0 && plan.annual>0})
        assertEquals(11,tariffs.map{it.slug to it.name}.toSet().size)
        assertTrue(products.all{p->pages.containsKey("/academy/"+p.slug+"/")})
    }
    @Test fun agricultureEditorialCoverage() {
        for(lang in listOf("fr","en","ar")){
            val p=pages.getValue(localized("/solutions/agricolte/",lang))
            assertTrue(p.blocks.count{it.kind=="h2"}>=4)
            assertTrue(p.links.any{it.path==localized("/academy/agricolte/",lang)})
        }
    }
    @Test fun unknown() { assertTrue(catalogue("non-existent-product").isEmpty()) }
}
