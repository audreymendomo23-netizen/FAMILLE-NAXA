package cm.naxa.loyable

import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalMotionDurationScale

/** Presentation only: respect Android animator policy and Compose duration scale. */
internal fun livingMotionDuration(enabled:Boolean,scale:Float,normal:Int):Int =
 if(enabled&&scale.isFinite()&&scale>0f)normal.coerceAtLeast(0) else 0

@Composable internal fun livingMotionEnabled():Boolean =
 livingMotionDuration(android.animation.ValueAnimator.areAnimatorsEnabled(),LocalMotionDurationScale.current?.scaleFactor?:1f,1)>0

internal fun <T> livingMotionSpec(enabled:Boolean,duration:Int):FiniteAnimationSpec<T> =
 if(enabled&&duration>0)tween(duration) else snap()
