package cm.naxa.loyable

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay

/** Keep the preview in the dashboard layout; host its Nav3 detail in a bounded window. */
@Composable internal fun LivingPhotoNavigator(decodedPhoto:ImageBitmap,asset:String,description:String,locale:String,active:Boolean){
 var expanded by remember(asset){mutableStateOf(false)}
 LaunchedEffect(active){if(!active)expanded=false}
 val openLabel=when(locale){"en"->"Enlarge photo";"ar"->"تكبير الصورة";"ff-CM"->"Ƴellit natal";else->"Agrandir la photo"}
 val closeLabel=when(locale){"en"->"Close photo";"ar"->"إغلاق الصورة";"ff-CM"->"Uddu natal";else->"Fermer la photo"}
 Image(bitmap=decodedPhoto,contentDescription=description,modifier=Modifier.fillMaxWidth().aspectRatio(16f/9f).clip(MaterialTheme.shapes.large).clickable(enabled=active,onClickLabel=openLabel){expanded=true}.testTag("living-photo-"+asset),contentScale=ContentScale.Crop)
 if(expanded&&active)LivingPhotoDetailWindow(decodedPhoto,description,locale){expanded=false}
}

@Composable internal fun LivingPhotoDetailWindow(decodedPhoto:ImageBitmap,description:String,locale:String,onClose:()->Unit){
 val closeLabel=when(locale){"en"->"Close photo";"ar"->"إغلاق الصورة";"ff-CM"->"Uddu natal";else->"Fermer la photo"}
 Dialog(onDismissRequest=onClose,properties=DialogProperties(usePlatformDefaultWidth=false)){
   Surface(Modifier.fillMaxWidth(.94f).fillMaxHeight(.90f),shape=MaterialTheme.shapes.extraLarge){
    val stack=remember{listOf("detail")}
    NavDisplay(backStack=stack,onBack=onClose,entryProvider={route->
     NavEntry(route){
      Column(Modifier.fillMaxSize().padding(12.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(8.dp)){
       TextButton(onClick=onClose,modifier=Modifier.testTag("living-photo-close")){Text(closeLabel)}
       Image(bitmap=decodedPhoto,contentDescription=description,modifier=Modifier.weight(1f).fillMaxWidth().testTag("living-photo-detail"),contentScale=ContentScale.Fit)
      }
     }
    })
    // A one-entry NavDisplay cannot pop its root. The dialog owns system Back:
    // register after NavDisplay so it closes the window, never the underlying dashboard.
    BackHandler(onBack=onClose)
   }
  }
}
