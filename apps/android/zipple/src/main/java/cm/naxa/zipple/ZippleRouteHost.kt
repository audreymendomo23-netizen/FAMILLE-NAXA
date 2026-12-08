package cm.naxa.zipple

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key

// The SDK35 implementation remains the reference. The isolated SDK36 build replaces
// only this host with the Navigation 3 adapter, retaining all métier content and authorization.
internal const val ZIPPLE_NAV3_HOST = false

@Composable
internal fun ZippleRouteHost(
    route: ZippleRoute,
    allowed: Set<ZippleRoute>,
    drawerOpen: Boolean,
    onBack: () -> Unit,
    content: @Composable (ZippleRoute) -> Unit
) {
    val safe=zippleSafeRoute(route,allowed)
    key(safe) { content(safe) }
}
