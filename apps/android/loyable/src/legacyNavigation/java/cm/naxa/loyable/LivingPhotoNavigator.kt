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

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable internal fun LivingPhotoNavigator(decodedPhoto:ImageBitmap,asset:String,description:String,locale:String,active:Boolean){
  var expanded by remember(asset){mutableStateOf(false)}
  LaunchedEffect(active){if(!active)expanded=false}
  BackHandler(enabled=expanded&&active){expanded=false}
  val openLabel=when(locale){"en"->"Enlarge photo";"ar"->"تكبير الصورة";"ff-CM"->"Ƴellit natal";else->"Agrandir la photo"}
  val closeLabel=when(locale){"en"->"Close photo";"ar"->"إغلاق الصورة";"ff-CM"->"Uddu natal";else->"Fermer la photo"}
  SharedTransitionLayout(Modifier.fillMaxWidth()){
   AnimatedContent(targetState=expanded,label="living-photo-detail"){detail->
    val ratio=if(detail)(decodedPhoto.width.toFloat()/decodedPhoto.height.toFloat()).coerceIn(.75f,1.8f) else 16f/9f
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
     Image(bitmap=decodedPhoto,contentDescription=description,modifier=Modifier.fillMaxWidth().sharedElement(rememberSharedContentState(asset),animatedVisibilityScope=this@AnimatedContent).aspectRatio(ratio).clip(MaterialTheme.shapes.large).clickable(onClickLabel=if(detail)closeLabel else openLabel){expanded=!detail}.testTag(if(detail)"living-photo-detail" else "living-photo-"+asset),contentScale=if(detail)ContentScale.Fit else ContentScale.Crop)
     if(detail)TextButton(onClick={expanded=false},modifier=Modifier.testTag("living-photo-close")){Text(closeLabel)}
    }
   }
  }
}

@Composable internal fun LivingPhotoDetailWindow(decodedPhoto:ImageBitmap,description:String,locale:String,onClose:()->Unit){
 val label=when(locale){"en"->"Close photo";"ar"->"إغلاق الصورة";"ff-CM"->"Uddu natal";else->"Fermer la photo"}
 androidx.compose.ui.window.Dialog(onDismissRequest=onClose,properties=androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth=false)){
  Surface(Modifier.fillMaxWidth(.94f).fillMaxHeight(.90f),shape=MaterialTheme.shapes.extraLarge){
   Column(Modifier.fillMaxSize().padding(12.dp)){
    TextButton(onClick=onClose,modifier=Modifier.testTag("living-photo-close")){Text(label)}
    Image(decodedPhoto,description,Modifier.weight(1f).fillMaxWidth().testTag("living-photo-detail"),contentScale=ContentScale.Fit)
   }
  }
 }
}
