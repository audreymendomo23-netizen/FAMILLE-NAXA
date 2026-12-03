package cm.naxa.grillad

import org.junit.Assert.assertEquals
import org.junit.Test

class GrilladInboxNotificationTest {
    @Test
    fun usesSelectedLanguageForGenericPreview() {
        assertEquals(
            "Une nouvelle information est disponible. Ouvrez l’application.",
            grilladInboxNotification("fr")
        )
        assertEquals("A new notification is available. Open GrillaD.", grilladInboxNotification("en"))
        assertEquals("Tintine · Uddit GrillaD", grilladInboxNotification("ff-CM"))
        assertEquals(grilladInboxNotification("fr"), grilladInboxNotification("unsupported"))
    }
}
