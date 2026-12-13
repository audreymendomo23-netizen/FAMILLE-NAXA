package cm.naxa.grillad
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import org.json.JSONObject

/** Existing editorial photo, not an image of the establishment or a predicted item. */
@Composable internal fun GrilladForecastHero(prediction:JSONObject?,tr:(String)->String){
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Image(painterResource(R.drawable.grillad_atelier_service),contentDescription=null,modifier=Modifier.fillMaxWidth().heightIn(max=260.dp).aspectRatio(1.65f).clip(MaterialTheme.shapes.extraLarge),contentScale=ContentScale.Crop)
  Text(tr("Estimation sur services clôturés, non garantie."),style=MaterialTheme.typography.bodyMedium)
  val estimate=prediction?.let{grilladReadNonnegative(it,"ca_estimate")}
  GrilladOperationAmount(tr("CA estimé au prochain service"),estimate?.let{"$it F"}?:tr("Données insuffisantes"))
 }
}
