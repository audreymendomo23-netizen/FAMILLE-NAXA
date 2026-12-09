package cm.naxa.loyable
import androidx.compose.runtime.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
@Composable internal fun LivingDirectHost(stack:List<LivingDirectDestination>,locale:String,onBack:()->Unit,content:@Composable (LivingDirectDestination)->Unit){
 if(stack.isNotEmpty())NavDisplay(backStack=stack,onBack=onBack,entryProvider={destination->NavEntry(destination){LivingDirectPage(destination,locale,onBack,content)}})
}
@Composable private fun LivingDirectPage(destination:LivingDirectDestination,locale:String,onBack:()->Unit,content:@Composable (LivingDirectDestination)->Unit){
 Column(Modifier.fillMaxSize().testTag("living-direct-"+destination.id)){
  TextButton(onClick=onBack,modifier=Modifier.testTag("living-direct-back")){Text(when(locale){"en"->"Back";"ar"->"رجوع";"ff-CM"->"Rutto";else->"Retour"})}
  Text(destination.title(locale),style=MaterialTheme.typography.headlineMedium,modifier=Modifier.fillMaxWidth().testTag("living-direct-title-"+destination.id))
  HorizontalDivider(Modifier.padding(vertical=8.dp))
  Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom=24.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){content(destination)}
 }
}
