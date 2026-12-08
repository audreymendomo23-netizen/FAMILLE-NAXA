package cm.naxa.zipple

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay

internal const val ZIPPLE_NAV3_HOST = true

/** Candidate only: use the same real workspace content and a bounded root/current stack.
 * Never compose another route (including the predictive destination) before authorization
 * and navigation state actually change. A drawer owns back while open.
 */
@Composable
internal fun ZippleRouteHost(
    route: ZippleRoute,
    allowed: Set<ZippleRoute>,
    drawerOpen: Boolean,
    onBack: () -> Unit,
    content: @Composable (ZippleRoute) -> Unit
) {
    val safe=zippleSafeRoute(route,allowed)
    val latestRoute by rememberUpdatedState(safe)
    val latestAllowed by rememberUpdatedState(allowed)
    val latestDrawer by rememberUpdatedState(drawerOpen)
    val latestBack by rememberUpdatedState(onBack)
    val latestContent by rememberUpdatedState(content)
    val stack=if(safe==ZippleRoute.HOME||drawerOpen) listOf(safe) else listOf(ZippleRoute.HOME,safe)
    val motion=android.animation.ValueAnimator.areAnimatorsEnabled()
    NavDisplay(
        backStack=stack,
        modifier=Modifier.fillMaxSize(),
        onBack={ if(zippleCanCommitBack(safe,latestRoute,latestAllowed,latestDrawer))latestBack() },
        transitionSpec={ if(motion) fadeIn(tween(180)) togetherWith fadeOut(tween(120)) else EnterTransition.None togetherWith ExitTransition.None },
        popTransitionSpec={ if(motion) fadeIn(tween(140)) togetherWith fadeOut(tween(140)) else EnterTransition.None togetherWith ExitTransition.None },
        predictivePopTransitionSpec={ if(motion) fadeIn(tween(140)) togetherWith fadeOut(tween(140)) else EnterTransition.None togetherWith ExitTransition.None },
        entryProvider={ key ->
            NavEntry(key) {
                // No stale or unauthorized business content during animation, including outgoing entries.
                if(key==latestRoute && key in latestAllowed) latestContent(key)
                else Box(Modifier.fillMaxSize())
            }
        }
    )
}
