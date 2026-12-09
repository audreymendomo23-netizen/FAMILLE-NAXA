package cm.naxa.kultiva

import androidx.navigation3.runtime.NavKey
import kotlinx.serialization.Serializable

@Serializable data object Today : NavKey
@Serializable data object Farm : NavKey
@Serializable data object Market : NavKey
@Serializable data object Assistant : NavKey
@Serializable data class Detail(val section: String) : NavKey

