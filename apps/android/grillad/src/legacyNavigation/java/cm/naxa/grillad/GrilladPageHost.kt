package cm.naxa.grillad
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.collect

/** Compatibility path on the existing family toolchain; commit the pop only on completed gesture. */
@Composable internal fun GrilladPageHost(history:List<String>,backEnabled:Boolean,onBack:()->Unit,modifier:Modifier=Modifier,content:@Composable (String)->Unit){
 val page=history.lastOrNull()?:"Accueil"
 var progress by remember(page){mutableFloatStateOf(0f)}
 val latestBack by rememberUpdatedState(onBack)
 val latestEnabled by rememberUpdatedState(backEnabled)
 PredictiveBackHandler(enabled=backEnabled&&history.size>1){events->
  try{events.collect{progress=it.progress.coerceIn(0f,1f)};if(latestEnabled)latestBack()}
  catch(e:CancellationException){throw e}
  finally{progress=0f}
 }
 Box(modifier.graphicsLayer{scaleX=1f-.035f*progress;scaleY=1f-.035f*progress;alpha=1f-.15f*progress}){
  key(page){GrilladPageReveal(page){content(page)}}
 }
}
