package cm.naxa.naxaservices

internal sealed interface MeetingChange {
    data class Interaction(val action: String, val value: String?, val target: String?) : MeetingChange
    data class Recording(val action: String, val recordingId: String?) : MeetingChange
}

internal data class PendingMeetingChange(val change: MeetingChange, val requestId: String)

/** Preserve the exact mutation across an uncertain response without adopting a different action. */
internal fun reserveMeetingChange(
    pending: PendingMeetingChange?,
    change: MeetingChange,
    newId: () -> String,
): PendingMeetingChange? {
    if (pending != null) return pending.takeIf { it.change == change }
    val recordingId = (change as? MeetingChange.Recording)?.recordingId
    return PendingMeetingChange(change, recordingId ?: newId())
}
