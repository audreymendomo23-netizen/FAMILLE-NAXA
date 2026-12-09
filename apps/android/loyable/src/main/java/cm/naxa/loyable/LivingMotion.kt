package cm.naxa.loyable

import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable

/** Presentation only: respect Android animator policy without introducing a new Compose API. */
internal fun livingMotionDuration(enabled:Boolean,normal:Int):Int =
 if(enabled)normal.coerceAtLeast(0) else 0

@Composable internal fun livingMotionEnabled():Boolean =
 android.animation.ValueAnimator.areAnimatorsEnabled()

internal fun <T> livingMotionSpec(enabled:Boolean,duration:Int):FiniteAnimationSpec<T> =
 livingMotionDuration(enabled,duration).let{if(it>0)tween(it) else snap()}
