package cm.naxa.loyable

import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.runtime.*
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer

/** Presentation only: respect Android animator policy without introducing a new Compose API. */
internal fun livingMotionDuration(enabled:Boolean,normal:Int):Int =
 if(enabled)normal.coerceAtLeast(0) else 0

@Composable internal fun livingMotionEnabled():Boolean =
 android.animation.ValueAnimator.areAnimatorsEnabled()

internal fun <T> livingMotionSpec(enabled:Boolean,duration:Int):FiniteAnimationSpec<T> =
 livingMotionDuration(enabled,duration).let{if(it>0)tween(it) else snap()}

// A single detail is present in the semantic tree; animation never duplicates actionable content.
@Composable internal fun LivingDetailReveal(content:@Composable ()->Unit){
 val motion=livingMotionEnabled()
 var shown by remember{mutableStateOf(false)}
 LaunchedEffect(Unit){shown=true}
 val fraction by animateFloatAsState(if(shown||!motion)1f else 0f,animationSpec=livingMotionSpec(motion,240),label="living-detail-reveal")
 Box(Modifier.graphicsLayer{alpha=.92f+.08f*fraction;translationY=(1f-fraction)*size.height.coerceAtMost(64f)*.15f}){content()}
}
