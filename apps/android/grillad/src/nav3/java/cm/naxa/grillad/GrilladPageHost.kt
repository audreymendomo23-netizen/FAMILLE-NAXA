package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.ui.NavDisplay

private data class GrilladRouteKey(val destination:String,val index:Int):NavKey
/** Actual NavDisplay over the same role-filtered history. Inactive previews never run business calls. */
@Composable internal fun GrilladPageHost(history:List<String>,backEnabled:Boolean,onBack:()->Unit,modifier:Modifier=Modifier,content:@Composable (String)->Unit){
 val stack=remember(history){history.ifEmpty{listOf("Accueil")}.mapIndexed{index,label->GrilladRouteKey(label,index)}}
 val latestStack by rememberUpdatedState(stack)
 val latestEnabled by rememberUpdatedState(backEnabled)
 val latestBack by rememberUpdatedState(onBack)
 val latestContent by rememberUpdatedState(content)
 val stableBack=remember{ {if(latestEnabled)latestBack()} }
 val stableEntries=remember{ {route:GrilladRouteKey->
  NavEntry(route){
   if(route==latestStack.last())GrilladPageReveal(route.destination){latestContent(route.destination)}
   else Surface(Modifier.fillMaxSize()){Box(Modifier.fillMaxSize().padding(24.dp),contentAlignment=Alignment.Center){Text(route.destination,style=MaterialTheme.typography.headlineMedium)}}
  }
 } }
 NavDisplay(backStack=stack,modifier=modifier,onBack=stableBack,entryProvider=stableEntries)
}
