package portal

import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Modifier
import androidx.navigation3.ui.LocalNavAnimatedContentScope

@OptIn(ExperimentalSharedTransitionApi::class)
internal val LocalPortalSharedScope = compositionLocalOf<SharedTransitionScope?> { null }

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable internal fun Modifier.portalShared(key:String):Modifier {
    val scope=LocalPortalSharedScope.current ?: return this
    return with(scope) {
        this@portalShared.sharedElement(
            sharedContentState=rememberSharedContentState(key=key),
            animatedVisibilityScope=LocalNavAnimatedContentScope.current
        )
    }
}
