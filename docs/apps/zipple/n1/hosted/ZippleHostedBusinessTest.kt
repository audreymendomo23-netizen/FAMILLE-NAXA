package cm.naxa.zipple

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ZippleHostedBusinessTest {
    @Test
    fun hostedBusinessAndSync() = runBlocking {
        val arguments = InstrumentationRegistry.getArguments()
        val initialRefresh = requireNotNull(arguments.getString("zippleHostedRefresh"))
        val eventId = requireNotNull(arguments.getString("zippleHostedEvent"))
        val api = "https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/"
        assertEquals(api + "zipple-n1", BuildConfig.ZIPPLE_API_URL)
        assertEquals(api + "zipple-business", BuildConfig.ZIPPLE_BUSINESS_API_URL)

        val auth = ZippleAuth(BuildConfig.ZIPPLE_API_URL)
        val session = auth.refresh(initialRefresh)
        val site = session.sites.single().id
        assertEquals("ZIPPLE fixture", session.name)
        assertEquals("3f68a6e8-9d60-4aa7-a146-2c7834f04bc1", site)
        assertTrue(session.refreshToken.orEmpty().isNotEmpty() && initialRefresh != session.refreshToken)

        val event = OfflineEvent(
            eventId = eventId,
            organizationId = session.organization,
            memberId = session.member,
            siteId = site,
            aggregateType = "n1_probe",
            payloadJson = """{"androidHosted":true}""",
            deviceSequence = 11,
            createdAtEpochMs = System.currentTimeMillis()
        )
        try {
            val business = ZippleBusiness(BuildConfig.ZIPPLE_BUSINESS_API_URL)
            val snapshot = business.call(session, site, "snapshot") as org.json.JSONObject
            val items = snapshot.getJSONArray("items")
            assertTrue((0 until items.length()).any {
                items.getJSONObject(it).optString("name") == "Article synthétique qualification ZIPPLE"
            })
            val dao = OfflineQueueDb.get(InstrumentationRegistry.getInstrumentation().targetContext).events()
            assertTrue(dao.enqueue(event))
            val queued = requireNotNull(dao.get(eventId))
            assertEquals("acknowledged", auth.sync(session, queued))
            assertEquals("acknowledged", auth.sync(session, queued))
        } finally {
            auth.logout(session.token)
        }

        val result = runCatching { auth.sync(session, event) }.exceptionOrNull()
        assertEquals(403, (result as? ZippleHttpException)?.status)
    }
}
