package cm.naxa.grillad
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.snap
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import org.json.JSONObject

/** The image is an explicitly credited reference unless a real product image exists. */
@Composable internal fun GrilladProductDetail(item:JSONObject,tr:(String)->String,onClose:()->Unit){
 var expanded by remember(item.optString("id")){mutableStateOf(false)}
 val motion=grilladDecorativeMotion()
 Column(Modifier.fillMaxWidth().fillMaxHeight(.88f).padding(horizontal=20.dp).testTag("grillad.commerce.detail.sheet"),verticalArrangement=Arrangement.spacedBy(12.dp)){
  Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
   Text(tr(item.optString("family")),style=MaterialTheme.typography.labelLarge,modifier=Modifier.weight(1f))
   TextButton(onClose){Text(tr("Fermer"))}
  }
  Column(Modifier.weight(1f).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(12.dp)){
   Text(item.optString("name"),style=MaterialTheme.typography.headlineMedium)
   AnimatedContent(targetState=expanded,transitionSpec={fadeIn(if(motion)tween(240)else snap()) togetherWith fadeOut(if(motion)tween(160)else snap())},label="grillad-product-photo"){large->
    GrilladMenuPhoto(item.optString("name"),tr,Modifier.fillMaxWidth(if(large)1f else .86f))
   }
   if(grilladReference(item.optString("name"))!=null)TextButton({expanded=!expanded},modifier=Modifier.fillMaxWidth()){Text(tr(if(expanded)"Réduire la photo" else "Agrandir la photo"))}
   GrilladOperationAmount(tr("Prix"),grilladQuantityLabel(item,"price").let{if(it=="—")it else "$it F"})
   GrilladAdaptiveMetrics(listOf(tr("Préparé") to grilladQuantityLabel(item,"prepared"),tr("Vendu") to grilladQuantityLabel(item,"sold"),tr("Restant") to grilladQuantityLabel(item,"remaining")))
  }
  Button(onClose,modifier=Modifier.fillMaxWidth().heightIn(min=56.dp)){Text(tr("Retour"))}
  Spacer(Modifier.height(8.dp))
 }
}
