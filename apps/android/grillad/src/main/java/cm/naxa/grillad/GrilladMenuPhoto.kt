package cm.naxa.grillad
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp

internal data class GrilladReference(val res:Int,val credit:String)
private val grilladReferencePhotos=mapOf(
 "Poisson braisé" to GrilladReference(R.drawable.grillad_menu_fish,"GuillaumeG · CC-BY-SA-3.0"),
 "Soya" to GrilladReference(R.drawable.grillad_menu_soya,"Black Lyn · CC-BY-SA-4.0"),
 "Brochettes de bœuf" to GrilladReference(R.drawable.grillad_menu_soya,"Black Lyn · CC-BY-SA-4.0"),
 "Poulet braisé" to GrilladReference(R.drawable.grillad_menu_chicken,"Vickyndende · CC-BY-SA-4.0"),
 "Porc braisé" to GrilladReference(R.drawable.grillad_menu_grilled_pork,"Eximiousincorp · CC-BY-SA-4.0"),
 "Brochettes de poulet" to GrilladReference(R.drawable.grillad_menu_chicken_skewers,"Benoît Prieur · CC0-1.0"),
 "Travers de porc" to GrilladReference(R.drawable.grillad_menu_pork_ribs,"Gunawan Kartapranata · CC-BY-SA-3.0"),
 "Omelette" to GrilladReference(R.drawable.grillad_menu_omelette,"Gaurav Dhwaj Khadka · CC-BY-SA-4.0")
)
internal fun grilladReference(name:String)=grilladReferencePhotos.entries.firstOrNull{grilladSearchKey(it.key)==grilladSearchKey(name)}?.value
@Composable internal fun GrilladMenuPhoto(name:String,tr:(String)->String){
 val ref=grilladReference(name)
 Column(Modifier.width(88.dp),horizontalAlignment=Alignment.CenterHorizontally){
  if(ref!=null){
   Image(painterResource(ref.res),contentDescription=name+" · Photo illustrative",modifier=Modifier.fillMaxWidth().aspectRatio(1.25f),contentScale=ContentScale.Fit)
   Text(ref.credit,style=MaterialTheme.typography.labelSmall)
  }else Text("Photo indisponible",style=MaterialTheme.typography.labelSmall)
 }
}
