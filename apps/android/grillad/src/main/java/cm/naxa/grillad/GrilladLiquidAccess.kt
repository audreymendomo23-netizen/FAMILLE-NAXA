package cm.naxa.grillad

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlin.math.sin
import kotlinx.coroutines.launch
import kotlinx.coroutines.coroutineScope
private data class GrilladLiquidFrame(val boundary:Animatable<Float,androidx.compose.animation.core.AnimationVector1D>,val phase:Animatable<Float,androidx.compose.animation.core.AnimationVector1D>)
private val LocalGrilladLiquidFrame=staticCompositionLocalOf<GrilladLiquidFrame?>{null}

/** Decorative position only: not an authorization or authentication progress value. */
internal fun grilladLiquidTarget(stage:String):Float=when(stage){
 "login"->.24f
 "invite"->.78f
 "first_use"->.62f
 "recovery"->.48f
 "v2-proof"->.74f
 "v2-setup"->.32f
 "v2-review"->.52f
 else->.24f
}
internal fun grilladLiquidBulge(progress:Float):Float =
 .09f+.14f*sin(progress.coerceIn(0f,1f)*kotlin.math.PI).toFloat()

/** A reversible full-height background; one live form remains above the decorative wave. */
@Composable internal fun GrilladLiquidAccessSurface(stage:String,modifier:Modifier=Modifier,content:@Composable BoxScope.()->Unit){
 val motion=grilladDecorativeMotion()
 val target=grilladLiquidTarget(stage)
 val boundary=remember{Animatable(target)}
 val phase=remember{Animatable(1f)}
 var previousStage by remember{mutableStateOf(stage)}
 LaunchedEffect(stage,motion){
  val changed=previousStage!=stage
  previousStage=stage
  if(!motion||!changed){
   boundary.snapTo(target);phase.snapTo(1f)
  }else{
   phase.snapTo(0f)
   coroutineScope{
    launch{boundary.animateTo(target,tween(560,easing=FastOutSlowInEasing))}
    launch{phase.animateTo(1f,tween(560,easing=FastOutSlowInEasing))}
   }
  }
 }
 val background=MaterialTheme.colorScheme.background
 Box(modifier,contentAlignment=Alignment.TopCenter){
  Box(Modifier.matchParentSize().drawWithCache{
   val w=size.width;val h=size.height
   val path=Path()
   val brush=Brush.verticalGradient(listOf(GrilladAtelier.burgundy.copy(alpha=.16f),GrilladAtelier.smoked.copy(alpha=.08f),Color.Transparent),startY=0f,endY=h.coerceAtLeast(1f))
   onDrawBehind{
   if(w<=0f||h<=0f)return@onDrawBehind
   val x=w*(if(motion)boundary.value else target)
   val bulge=w*(if(motion)grilladLiquidBulge(phase.value) else .09f)
   drawRect(background)
   path.reset()
   path.apply{
    moveTo(0f,0f);lineTo(x,0f)
    cubicTo(x+bulge,h*.20f,x-bulge,h*.36f,x,h*.52f)
    cubicTo(x+bulge,h*.74f,x-bulge,h*.87f,x,h)
    lineTo(0f,h);close()
   }
   // Maintain readable foreground on both palettes; the wave never overlays controls.
   drawPath(path,brush)
   val radius=minOf(h*.035f,w*.045f)
   drawCircle(GrilladAtelier.ember.copy(alpha=.10f),radius=radius,center=Offset((x+w*.12f).coerceIn(radius,w-radius),h*.20f))
   }
  })
  CompositionLocalProvider(LocalGrilladLiquidFrame provides remember(boundary,phase){GrilladLiquidFrame(boundary,phase)}){content()}
 }
}

/** Compact high contrast accent, separate from the single interactive form. */
@Composable internal fun GrilladLiquidAccessHeading(stage:String,title:String){
 val target=grilladLiquidTarget(stage)
 val motion=grilladDecorativeMotion()
 val shared=LocalGrilladLiquidFrame.current
 val fallback=remember{Animatable(target)}
 LaunchedEffect(stage,motion,shared){if(shared==null){if(motion)fallback.animateTo(target,tween(560,easing=FastOutSlowInEasing))else fallback.snapTo(target)}}
 val boundary=shared?.boundary?:fallback
 val background=MaterialTheme.colorScheme.surfaceContainerHigh
 val compact=androidx.compose.ui.platform.LocalDensity.current.fontScale>1.3f||androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp<600
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(4.dp)){
  Box(Modifier.fillMaxWidth().height(if(compact)24.dp else if(stage=="login")36.dp else 64.dp).clip(MaterialTheme.shapes.extraLarge).testTag("grillad.auth.liquid."+stage).drawWithCache{
   val w=size.width;val h=size.height
   val path=Path()
   val brush=Brush.horizontalGradient(listOf(GrilladAtelier.burgundy,GrilladAtelier.smoked),startX=0f,endX=w.coerceAtLeast(1f))
   onDrawBehind{
    if(w<=0f||h<=0f)return@onDrawBehind
    val x=w*(if(motion)boundary.value else target)
    val b=w*(if(motion&&shared!=null)grilladLiquidBulge(shared.phase.value)else .12f)
    drawRect(background)
    path.reset()
    path.apply{moveTo(0f,0f);lineTo(x,0f);cubicTo(x+b,h*.2f,x-b,h*.35f,x,h*.52f);cubicTo(x+b,h*.74f,x-b,h*.87f,x,h);lineTo(0f,h);close()}
    drawPath(path,brush)
    val radius=minOf(h*.14f,w*.20f)
    drawCircle(GrilladAtelier.ember,radius=radius,center=Offset((x+h*.27f).coerceIn(radius,w-radius),h*.33f))
   }
  })
  Text(title,style=MaterialTheme.typography.headlineMedium,fontWeight=FontWeight.Bold,modifier=Modifier.semantics{heading()})
 }
}
