package cm.naxa.duo.offline

import org.junit.Assert.*
import org.junit.Test

class ScopedOutboxPolicyTest {
    private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
    private val scope=OutboxScope("campus237",id(1),id(2),id(3),id(4))
    private val intent=OutboxIntent(id(5),scope,"fee_allocation_review",id(6),1)
    private val receipt=TransportReceipt(id(5),scope,"fee_allocation_review","acknowledged")
    @Test fun exactReceiptMatches(){assertTrue(ScopedOutboxPolicy.matches(intent,receipt))}
    @Test fun crossScopeFails(){
        for(s in listOf(scope.copy(appId="naxa-hotel"),scope.copy(organizationId=id(7)),scope.copy(memberId=id(7)),scope.copy(siteId=id(7)),scope.copy(deviceId=id(7)))) assertFalse(ScopedOutboxPolicy.matches(intent,receipt.copy(scope=s)))
    }
    @Test fun wrongEventActionOrStateFails(){
        assertFalse(ScopedOutboxPolicy.matches(intent,receipt.copy(eventId=id(9))))
        assertFalse(ScopedOutboxPolicy.matches(intent,receipt.copy(action="booking_review")))
        assertFalse(ScopedOutboxPolicy.matches(intent,receipt.copy(state="queued")))
        assertFalse(ScopedOutboxPolicy.matches(intent,receipt.copy(state="confirmed")))
    }
    @Test fun actionAllowlistExcludesPausedProduct(){
        assertTrue(ScopedOutboxPolicy.allowedAction("naxa-hotel","booking_review"))
        assertFalse(ScopedOutboxPolicy.allowedAction("naxa-hotel","fee_allocation_review"))
        assertFalse(ScopedOutboxPolicy.allowedAction("kiosko","booking_review"))
    }
    @Test fun malformedIdentifiersRejected(){
        assertFalse(ScopedOutboxPolicy.canonicalId("1-1-1-1-1"))
        assertThrows(IllegalArgumentException::class.java){scope.copy(deviceId="wrong")}
        assertThrows(IllegalArgumentException::class.java){intent.copy(action="booking_review")}
    }
}
