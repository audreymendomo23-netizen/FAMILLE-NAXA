package cm.naxa.grillad
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import org.json.JSONObject

/** A product consultation is not a sale. Only the existing read model and credited image are shown. */
@Composable internal fun GrilladProductDetail(item:JSONObject,tr:(String)->String,onClose:()->Unit,photoModifier:Modifier=Modifier){
 var expanded by remember(item.optString("id")){mutableStateOf(false)}
 val motion=grilladDecorativeMotion()
 Column(Modifier.fillMaxWidth().testTag("grillad.commerce.detail.sheet"),verticalArrangement=Arrangement.spacedBy(12.dp)){
  Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
   Text(tr(item.optString("family")),style=MaterialTheme.typography.labelLarge,modifier=Modifier.weight(1f))
   TextButton(onClose,modifier=Modifier.testTag("grillad.commerce.detail.close")){Text(tr("Fermer"))}
  }
  Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.primaryContainer,contentColor=MaterialTheme.colorScheme.onPrimaryContainer){
   Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text(item.optString("name"),style=MaterialTheme.typography.headlineSmall,modifier=Modifier.testTag("grillad.commerce.detail.title"))
    val priceText=grilladQuantityLabel(item,"price").let{if(it=="—")it else "$it F"}
    Text(priceText,style=MaterialTheme.typography.titleLarge,modifier=Modifier.testTag("grillad.commerce.detail.price").semantics{contentDescription=tr("Prix")+" : "+priceText})
   }
  }
  val resize=if(motion)Modifier.animateContentSize(tween(280))else Modifier
  Box(Modifier.fillMaxWidth(),contentAlignment=Alignment.Center){
   GrilladMenuPhoto(item.optString("name"),tr,resize.fillMaxWidth(if(expanded)1f else .86f),photoModifier=photoModifier,heroHeight=if(grilladReference(item.optString("name"))!=null)grilladEditorialHeroHeight(detail=true)else null)
  }
  if(grilladReference(item.optString("name"))!=null)TextButton({expanded=!expanded},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.commerce.detail.photo").semantics{stateDescription=tr(if(expanded)"Photo agrandie" else "Photo réduite")}){Text(tr(if(expanded)"Réduire la photo" else "Agrandir la photo"))}
  GrilladAdaptiveMetrics(listOf(tr("Préparé") to grilladQuantityLabel(item,"prepared"),tr("Vendu") to grilladQuantityLabel(item,"sold"),tr("Restant") to grilladQuantityLabel(item,"remaining")))
  Button(onClose,modifier=Modifier.fillMaxWidth().heightIn(min=56.dp)){Text(tr("Retour"))}
 }
}
