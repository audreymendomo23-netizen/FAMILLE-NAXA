package cm.naxa.naxaservices

import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.UUID

private val meetingCalendarTime =
    DateTimeFormatter.ofPattern("uuuuMMdd'T'HHmmss'Z'", Locale.ROOT).withZone(ZoneOffset.UTC)

internal fun meetingCalendarFile(
    id: String,
    title: String,
    starts: Instant,
    durationMinutes: Int,
    revision: Int,
    cancelled: Boolean,
    generatedAt: Instant = Instant.now(),
): String {
    require(UUID.fromString(id).toString() == id && revision > 0 && durationMinutes in 5..480)
    val summary = title.replace("\\", "\\\\")
        .replace("\r\n", "\\n").replace("\r", "\\n").replace("\n", "\\n")
        .replace(",", "\\,").replace(";", "\\;")
    return listOf(
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//NAXA SERVICES//Local calendar//EN",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        "UID:$id@naxa-services",
        "DTSTAMP:${meetingCalendarTime.format(generatedAt)}",
        "DTSTART:${meetingCalendarTime.format(starts)}",
        "DTEND:${meetingCalendarTime.format(starts.plusSeconds(durationMinutes * 60L))}",
        "SEQUENCE:$revision",
        "STATUS:" + if (cancelled) "CANCELLED" else "CONFIRMED",
        "SUMMARY:$summary",
        "CLASS:PRIVATE",
        "END:VEVENT",
        "END:VCALENDAR",
    ).joinToString(separator = "\r\n", postfix = "\r\n", transform = ::foldCalendarLine)
}

private fun foldCalendarLine(line: String): String = buildString {
    var index = 0
    var bytes = 0
    while (index < line.length) {
        val codePoint = line.codePointAt(index)
        val characters = String(Character.toChars(codePoint))
        val size = characters.toByteArray(Charsets.UTF_8).size
        if (bytes + size > 75) {
            append("\r\n ")
            bytes = 1
        }
        append(characters)
        bytes += size
        index += characters.length
    }
}
