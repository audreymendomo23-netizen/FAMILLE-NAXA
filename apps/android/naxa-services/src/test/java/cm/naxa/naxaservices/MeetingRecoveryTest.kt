package cm.naxa.naxaservices

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

class MeetingRecoveryTest {
    @Test fun uncertainOperationsKeepTheirOriginalRequest() {
        var ids = 0
        fun nextId() = "event-${++ids}"
        val reaction = MeetingChange.Interaction("reaction", "like", null)
        val first = requireNotNull(reserveMeetingChange(null, reaction, ::nextId))
        assertSame(first, reserveMeetingChange(first, reaction.copy(), ::nextId))
        assertNull(reserveMeetingChange(first, reaction.copy(value = "clap"), ::nextId))
        assertNull(reserveMeetingChange(first, MeetingChange.Recording("start", null), ::nextId))
        val start = MeetingChange.Recording("start", null)
        val recording = requireNotNull(reserveMeetingChange(null, start, ::nextId))
        val stop = MeetingChange.Recording("stop", recording.requestId)
        assertSame(recording, reserveMeetingChange(recording, start.copy(), ::nextId))
        assertNull(reserveMeetingChange(recording, stop, ::nextId))
        val stopped = requireNotNull(reserveMeetingChange(null, stop, ::nextId))
        assertEquals(recording.requestId, stopped.requestId)
        assertEquals(2, ids)
    }

    @Test fun calendarRevisionsRetainUidAndDoNotInjectCalendarProperties() {
        val start = Instant.parse("2026-12-11T09:00:00Z")
        val id = "81b8dd20-69d9-46c5-aac6-d93a0bde56f9"
        val title = "Réunion; équipe, suivi\r\nATTENDEE:private " + "🟡".repeat(26)
        val scheduled = meetingCalendarFile(id, title, start, 45, 2, false, start)
        val cancelled = meetingCalendarFile(id, title, start, 45, 3, true, start)
        assertTrue(scheduled.contains("UID:$id@naxa-services\r\n"))
        assertTrue(cancelled.contains("UID:$id@naxa-services\r\n"))
        assertTrue(cancelled.contains("SEQUENCE:3\r\nSTATUS:CANCELLED\r\n"))
        assertTrue(scheduled.contains("DTEND:20261211T094500Z\r\n"))
        assertTrue(scheduled.contains("CLASS:PRIVATE\r\n"))
        assertFalse(scheduled.contains("\r\nATTENDEE:"))
        assertTrue(scheduled.split("\r\n").all { it.toByteArray(Charsets.UTF_8).size <= 75 })
        assertTrue(scheduled.replace("\r\n ", "").contains("Réunion\\; équipe\\, suivi\\nATTENDEE:private " + "🟡".repeat(26)))
    }
}
