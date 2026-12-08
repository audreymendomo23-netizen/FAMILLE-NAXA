package cm.naxa.grillad
import androidx.compose.animation.core.*
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.dp

/** Never animate a financial value itself: display the confirmed value immediately. */
@Composable internal fun GrilladPageReveal(route:String,content:@Composable ()->Unit){
 val motion=android.animation.ValueAnimator.areAnimatorsEnabled()&&LocalWindowInfo.current.isWindowFocused
 val progress=remember(route){Animatable(if(motion)0f else 1f)}
 LaunchedEffect(route,motion){
  if(motion){progress.snapTo(0f);progress.animateTo(1f,tween(220,easing=FastOutSlowInEasing))}
  else progress.snapTo(1f)
 }
 Box(Modifier.fillMaxSize().graphicsLayer{
  val p=if(motion)progress.value else 1f
  alpha=.68f+.32f*p
  translationY=(1f-p)*8.dp.toPx()
 }){content()}
}
