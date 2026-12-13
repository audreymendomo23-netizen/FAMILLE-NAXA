package cm.naxa.grillad
import androidx.compose.animation.core.*
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.LocalContext
import android.app.ActivityManager
import android.content.Context
import androidx.compose.ui.unit.dp

/** Decorative effects are optional; essential navigation and content never depend on them. */
internal fun grilladDecorativeMotionAllowed(animators:Boolean,focused:Boolean,lowRam:Boolean)=animators&&focused&&!lowRam
@Composable internal fun grilladDecorativeMotion():Boolean{
 val context=LocalContext.current
 val lowRam=remember(context){(context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)?.isLowRamDevice?:false}
 return grilladDecorativeMotionAllowed(android.animation.ValueAnimator.areAnimatorsEnabled(),LocalWindowInfo.current.isWindowFocused,lowRam)
}

/** Never animate a financial value itself: display the confirmed value immediately. */
@Composable internal fun GrilladPageReveal(route:String,content:@Composable ()->Unit){
 val motion=grilladDecorativeMotion()
 val progress=remember(route){Animatable(if(motion)0f else 1f)}
 LaunchedEffect(route,motion){
  if(motion){progress.snapTo(0f);progress.animateTo(1f,tween(220,easing=FastOutSlowInEasing))}
  else progress.snapTo(1f)
 }
 Box(Modifier.fillMaxSize().graphicsLayer{
  val p=if(motion)progress.value else 1f
  alpha=1f
  translationY=(1f-p)*8.dp.toPx()
 }){content()}
}

/** Scroll reveal is reversible, never removes content/semantics and never moves a touch target. */
internal fun grilladScrollOpacity(visibleFraction:Float):Float=.86f+.14f*visibleFraction.coerceIn(0f,1f)
internal fun Modifier.grilladScrollReveal():Modifier=composed{
 val motion=grilladDecorativeMotion()
 var visibleFraction by remember{mutableFloatStateOf(1f)}
 val opacity by animateFloatAsState(if(motion)grilladScrollOpacity(visibleFraction)else 1f,animationSpec=tween(140),label="grillad-scroll")
 if(!motion) this else this.onGloballyPositioned{coordinates->
  if(coordinates.isAttached){
   val bounds=coordinates.boundsInWindow()
   val h=coordinates.size.height
   val fraction=if(h>0)(bounds.height/h).coerceIn(0f,1f)else 1f
   val bucket=(fraction*4).toInt()/4f
   if(visibleFraction!=bucket)visibleFraction=bucket
  }
 }.graphicsLayer{alpha=if(motion)opacity else 1f}
}
@Composable internal fun GrilladTabMotion(selected:Boolean,content:@Composable ()->Unit){
 val motion=grilladDecorativeMotion()
 val scale by animateFloatAsState(if(selected&&motion)1.08f else 1f,
  animationSpec=if(motion)spring(dampingRatio=Spring.DampingRatioNoBouncy,stiffness=Spring.StiffnessMedium)else snap(),label="grillad-tab")
 Box(Modifier.graphicsLayer{scaleX=scale;scaleY=scale}){content()}
}
@Composable internal fun Modifier.grilladPressMotion(source:MutableInteractionSource):Modifier{
 val pressed by source.collectIsPressedAsState()
 val motion=grilladDecorativeMotion()
 val scale by animateFloatAsState(if(pressed&&motion).985f else 1f,
  animationSpec=if(motion)spring(dampingRatio=Spring.DampingRatioNoBouncy,stiffness=Spring.StiffnessMedium)else snap(),label="grillad-press")
 return this.graphicsLayer{scaleX=scale;scaleY=scale}
}
