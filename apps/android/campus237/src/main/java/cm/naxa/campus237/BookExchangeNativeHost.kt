package cm.naxa.campus237

import cm.naxa.duo.offline.NativeWorkspaceHost
import cm.naxa.duo.offline.OutboxScope
import org.json.JSONObject
import java.util.UUID

// Host extension uses the existing verified session, HTTPS gateway, and exact scope.
// No credentials, session or personal identifiers are accepted from Compose.
interface BookExchangeNativeHost : NativeWorkspaceHost {
    suspend fun bookRequest(scope: OutboxScope, action: String, args: JSONObject): JSONObject?
}
object BookNativePolicy {
    val modes = setOf("barter","compensation","sale","donation")
    val conditions = setOf("new","very_good","good","acceptable","damaged")
    private val uuid = Regex("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
    fun reference(v: String) = uuid.matches(v)
    fun canDraft(mode: String, price: Long, items: List<String>, wanted: List<String>): Boolean =
        mode in modes && items.size in 1..40 && wanted.size <= 40 &&
        (items+wanted).all(::reference) && items.distinct().size == items.size && wanted.distinct().size == wanted.size &&
        if(mode=="sale") price in 1..9007199254740991L && wanted.isEmpty()
        else price==0L && if(mode=="donation") wanted.isEmpty() else wanted.isNotEmpty()
    fun newId(): String = UUID.randomUUID().toString()
}
