package cm.naxa.duo.offline

import java.util.UUID

// Adaptation de BootikScopedEvent / BootikReceiptPolicy.
// Métadonnées uniquement : aucun corps métier, identité civile, PIN ou token.
data class OutboxScope(val appId: String, val organizationId: String, val memberId: String, val siteId: String, val deviceId: String) {
    init {
        require(appId in setOf("campus237", "naxa-hotel"))
        require(listOf(organizationId, memberId, siteId, deviceId).all(ScopedOutboxPolicy::canonicalId))
    }
}
data class OutboxIntent(val eventId: String, val scope: OutboxScope, val action: String, val aggregateId: String, val createdAt: Long) {
    init {
        require(ScopedOutboxPolicy.canonicalId(eventId) && ScopedOutboxPolicy.canonicalId(aggregateId))
        require(ScopedOutboxPolicy.allowedAction(scope.appId, action))
        require(createdAt > 0)
    }
}
data class TransportReceipt(val eventId: String, val scope: OutboxScope, val action: String, val state: String)
object ScopedOutboxPolicy {
    fun canonicalId(value: String): Boolean = runCatching { UUID.fromString(value).toString() == value }.getOrDefault(false)
    fun allowedAction(appId: String, action: String): Boolean = when(appId) {
        "campus237" -> action == "fee_allocation_review"
        "naxa-hotel" -> action == "booking_review"
        else -> false
    }
    // Call only with a receipt received from an authenticated server transport.
    // No transport is implemented in this candidate; a matching receipt alone is not proof.
    fun matches(intent: OutboxIntent, receipt: TransportReceipt): Boolean =
        receipt.eventId == intent.eventId && receipt.scope == intent.scope &&
        receipt.action == intent.action && receipt.state in setOf("acknowledged", "conflict", "rejected")
}
