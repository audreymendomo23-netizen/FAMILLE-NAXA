package cm.naxa.zipple

import org.json.JSONException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.URL

class ZippleFinanceDriveTest {
    private fun client(vararg responses: String): ZippleFinanceDriveClient {
        val body = responses.iterator()
        return ZippleFinanceDriveClient { url ->
            val response = body.next()
            object : HttpURLConnection(url) {
                override fun connect() = Unit
                override fun disconnect() = Unit
                override fun usingProxy() = false
                override fun getResponseCode() = HTTP_OK
                override fun getInputStream() = ByteArrayInputStream(response.toByteArray(Charsets.UTF_8))
            }
        }
    }

    @Test
    fun acceptsAnEmptyDriveListingWithoutAFilesField() {
        assertEquals(emptyList<ZippleFinanceDriveFile>(), client("{}").list("fixture-token"))
        assertEquals(
            emptyList<ZippleFinanceDriveFile>(),
            client("""{"files":[{"id":"folder"}]}""", "{}").list("fixture-token")
        )
    }

    @Test
    fun rejectsAPresentFilesFieldWithTheWrongType() {
        for (response in listOf("""{"files":null}""", """{"files":{}}""")) {
            assertThrows(JSONException::class.java) { client(response).list("fixture-token") }
        }
    }
}
