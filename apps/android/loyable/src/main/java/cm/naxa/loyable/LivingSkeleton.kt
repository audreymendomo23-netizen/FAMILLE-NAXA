package cm.naxa.loyable
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.unit.dp
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.platform.LocalDensity

@Composable internal fun LivingSkeletonBlock(modifier:Modifier=Modifier){
 val base=MaterialTheme.colorScheme.surfaceVariant
 if(!livingMotionEnabled()){Box(modifier.clip(MaterialTheme.shapes.large).background(base));return}
 val transition=rememberInfiniteTransition(label="living-skeleton")
 val phase=transition.animateFloat(initialValue=-1f,targetValue=2f,animationSpec=infiniteRepeatable(tween(1250,easing=LinearEasing)),label="shimmer")
 val highlight=MaterialTheme.colorScheme.surface
 // Read phase during drawing; use measured size rather than fixed pixel distances.
 Box(modifier.clip(MaterialTheme.shapes.large).drawBehind{
  val x=phase.value*size.width
  drawRect(Brush.linearGradient(listOf(base,highlight,base),start=Offset(x,0f),end=Offset(x+size.width.coerceAtLeast(1f)*.7f,size.height)))
 })

}
@Composable internal fun LivingDashboardSkeleton(){
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(10.dp)){
  LivingSkeletonBlock(Modifier.fillMaxWidth().height(136.dp))
  val fontScale=LocalDensity.current.fontScale
  BoxWithConstraints(Modifier.fillMaxWidth()){
   if(livingMetricColumns(maxWidth.value,fontScale)==1){
    Column(verticalArrangement=Arrangement.spacedBy(10.dp)){repeat(2){LivingSkeletonBlock(Modifier.fillMaxWidth().height(64.dp))}}
   }else Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp)){
    repeat(2){LivingSkeletonBlock(Modifier.weight(1f).height(64.dp))}
   }
  }
 }
}

@Composable internal fun LivingListSkeleton(){
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(10.dp)){
  repeat(3){LivingSkeletonBlock(Modifier.fillMaxWidth().height(52.dp))}
 }
}
