package cm.naxa.loyable
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import kotlinx.coroutines.CancellationException

@OptIn(ExperimentalFoundationApi::class)
@Composable internal fun Modifier.livingFocusTarget(ids:Set<String>,request:Pair<String,Int>?):Modifier{
 val requester=remember{BringIntoViewRequester()}
 LaunchedEffect(request){if(request?.first?.let{it in ids}==true){
  withFrameNanos{}
  try{requester.bringIntoView()}catch(e:CancellationException){throw e}catch(_:IllegalStateException){}
 }}
 return bringIntoViewRequester(requester)
}
@Composable internal fun LivingFocusedModule(id:String,request:Pair<String,Int>?,aliases:Set<String> = emptySet(),content:@Composable ()->Unit){
 Column(Modifier.fillMaxWidth().livingFocusTarget(aliases+id,request).testTag("living-focus-"+id)){LoyableModule(content)}
}
