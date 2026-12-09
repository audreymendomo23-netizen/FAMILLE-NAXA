package cm.naxa.kultiva

import android.content.Context
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json

// Dedicated local demo storage. Atomic single-key commit; no real account or remote acknowledgement.
class FarmStore(context:Context){
    private val prefs=context.getSharedPreferences("kultiva_agriculture_v1",Context.MODE_PRIVATE)
    fun load():FarmState {
        val text=prefs.getString("state",null)?:return FarmState()
        return Json.decodeFromString<FarmState>(text).also{require(it.schema==1)}
    }
    fun save(state:FarmState):Boolean=prefs.edit().putString("state",Json.encodeToString(state)).commit()
}
