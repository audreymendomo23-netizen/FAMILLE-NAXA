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
import androidx.compose.ui.draw.clip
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

/** A reversible curved boundary; the active form appears immediately and exactly once.
 * No captured credentials, tap interception, network calls or artificial delays. */
@Composable internal fun GrilladLiquidAccessHeading(stage:String,title:String){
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
    launch{boundary.animateTo(target,tween(460,easing=FastOutSlowInEasing))}
    launch{phase.animateTo(1f,tween(460,easing=FastOutSlowInEasing))}
   }
  }
 }
 val background=MaterialTheme.colorScheme.surfaceContainerHigh
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(10.dp)){
  Canvas(Modifier.fillMaxWidth().height(if(stage=="login")44.dp else 76.dp).clip(MaterialTheme.shapes.extraLarge).testTag("grillad.auth.liquid."+stage)){
   val w=size.width;val h=size.height
   if(w<=0f||h<=0f)return@Canvas
   val x=w*(if(motion)boundary.value else target)
   val bulge=w*(if(motion)grilladLiquidBulge(phase.value) else .09f)
   drawRect(background)
   val path=Path().apply{
    moveTo(0f,0f);lineTo(x,0f)
    cubicTo(x+bulge,h*.20f,x-bulge,h*.36f,x,h*.52f)
    cubicTo(x+bulge,h*.74f,x-bulge,h*.87f,x,h)
    lineTo(0f,h);close()
   }
   drawPath(path,Brush.horizontalGradient(listOf(GrilladAtelier.burgundy,GrilladAtelier.smoked),startX=0f,endX=w))
   val radius=minOf(h*.14f,w*.20f)
   drawCircle(GrilladAtelier.ember,radius=radius,center=Offset((x+h*.27f).coerceIn(radius,w-radius),h*.33f))
  }
  Text(title,style=MaterialTheme.typography.headlineMedium,fontWeight=FontWeight.Bold,modifier=Modifier.semantics{heading()})
 }
}
