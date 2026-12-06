package cm.naxa.naxaservices

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

class NativeBridgeGrantRevalidationTest {
    private val grant = "12345678-1234-1234-1234-123456789abc"
    private val device = "87654321-4321-4321-4321-cba987654321"
    private val other = "11111111-1111-1111-1111-111111111111"
    private val now = 1700000000000L
    private val lease = now + 60000L

    private fun row(id: String = grant, deviceId: String = device, expires: Long = lease) =
        JSONObject().put("id", id).put("device_id", deviceId)
            .put("expires_at", Instant.ofEpochMilli(expires).toString())
    private fun reply(vararg rows: JSONObject, state: String = "linked") =
        JSONObject().put("state", state).put("grants", JSONArray(rows.toList()))
    private fun allowed(value: JSONObject, time: Long = now) =
        nsBridgeGrantStillValid(value, grant, device, lease, time)

    @Test fun matchingPersonalGrantAllowsOnlyExistingLease() {
        assertTrue(allowed(reply(row())))
        assertTrue(allowed(reply(row(expires = lease + 60000))))
    }
    @Test fun withdrawnOrForeignGrantDenied() {
        assertFalse(allowed(reply()))
        assertFalse(allowed(reply(row(id = other))))
        assertFalse(allowed(reply(row(deviceId = other))))
    }
    @Test fun shortenedOrExpiredLeaseDenied() {
        assertFalse(allowed(reply(row(expires = lease - 1))))
        assertFalse(allowed(reply(row()), lease))
    }
    @Test fun unavailableMalformedAndAmbiguousResponsesDenied() {
        assertFalse(allowed(reply(row(), state = "unavailable")))
        assertFalse(allowed(JSONObject()))
        assertFalse(allowed(reply(row(), row())))
        assertFalse(allowed(reply(row().put("expires_at", "invalid"))))
        assertFalse(allowed(reply(row().put("id", "invalid"))))
    }
    @Test fun oversizedGrantListDenied() {
        val rows = Array(101) { row() }
        assertFalse(allowed(reply(*rows)))
    }
}
