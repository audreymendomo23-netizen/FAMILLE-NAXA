package cm.naxa.loyable
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.activity.compose.BackHandler
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp

import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import androidx.navigation3.ui.LocalNavAnimatedContentScope

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable internal fun LivingPhotoNavigator(decodedPhoto:ImageBitmap,asset:String,description:String,locale:String,active:Boolean){
 val stack=remember(asset){mutableStateListOf("preview")}
 val routeActive by rememberUpdatedState(active)
 fun close(){if(stack.size>1)stack.removeAt(stack.lastIndex)}
 LaunchedEffect(active){if(!active)close()}
 val openLabel=when(locale){"en"->"Enlarge photo";"ar"->"تكبير الصورة";"ff-CM"->"Ƴellit natal";else->"Agrandir la photo"}
 val closeLabel=when(locale){"en"->"Close photo";"ar"->"إغلاق الصورة";"ff-CM"->"Uddu natal";else->"Fermer la photo"}
 SharedTransitionLayout(Modifier.fillMaxWidth()){
  NavDisplay(backStack=stack,onBack={close()},entryProvider={route->
   NavEntry(route){
    val detail=route=="detail"
    val ratio=if(detail)(decodedPhoto.width.toFloat()/decodedPhoto.height.toFloat()).coerceIn(.75f,1.8f) else 16f/9f
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
     Image(bitmap=decodedPhoto,contentDescription=description,modifier=Modifier.fillMaxWidth().sharedElement(rememberSharedContentState(asset),animatedVisibilityScope=LocalNavAnimatedContentScope.current).aspectRatio(ratio).clip(MaterialTheme.shapes.large).clickable(onClickLabel=if(detail)closeLabel else openLabel){if(routeActive){if(detail)close() else if(stack.size==1)stack.add("detail")}}.testTag(if(detail)"living-photo-detail" else "living-photo-"+asset),contentScale=if(detail)ContentScale.Fit else ContentScale.Crop)
     if(detail)TextButton(onClick={close()},modifier=Modifier.testTag("living-photo-close")){Text(closeLabel)}
    }
   }
  })
 }
}
