package cm.naxa.grillad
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

@Composable internal fun GrilladSkeletonBlock(modifier:Modifier=Modifier){
 val base=MaterialTheme.colorScheme.surfaceVariant
 if(!grilladDecorativeMotion()){Box(modifier.clip(MaterialTheme.shapes.large).background(base));return}
 val transition=rememberInfiniteTransition(label="grillad-skeleton")
 val phase by transition.animateFloat(initialValue=-1f,targetValue=2f,animationSpec=infiniteRepeatable(tween(1250,easing=LinearEasing)),label="shimmer")
 val highlight=MaterialTheme.colorScheme.surface
 Box(modifier.clip(MaterialTheme.shapes.large).background(Brush.linearGradient(listOf(base,highlight,base),start=Offset(phase*500f,0f),end=Offset(phase*500f+350f,300f))))
}
@Composable internal fun GrilladDashboardSkeleton(){
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(10.dp)){
  GrilladSkeletonBlock(Modifier.fillMaxWidth().height(190.dp))
  Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp)){
   GrilladSkeletonBlock(Modifier.weight(1f).height(82.dp))
   GrilladSkeletonBlock(Modifier.weight(1f).height(82.dp))
  }
 }
}

@Composable internal fun GrilladListSkeleton(){
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(10.dp)){
  repeat(3){GrilladSkeletonBlock(Modifier.fillMaxWidth().height(52.dp))}
 }
}

@Composable internal fun GrilladCommerceSkeleton(){
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(12.dp)){
  GrilladSkeletonBlock(Modifier.fillMaxWidth().height(52.dp))
  Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){repeat(3){GrilladSkeletonBlock(Modifier.weight(1f).height(32.dp))}}
  repeat(2){Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp)){repeat(2){Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(6.dp)){GrilladSkeletonBlock(Modifier.fillMaxWidth().aspectRatio(1.25f));GrilladSkeletonBlock(Modifier.fillMaxWidth().height(24.dp))}}}}
 }
}
