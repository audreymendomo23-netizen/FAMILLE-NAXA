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
import androidx.compose.ui.unit.Dp

internal data class GrilladReference(val res:Int,val credit:String,val source:String,val licenseUrl:String)
private val grilladReferencePhotos=mapOf(
 "Poisson braisé" to GrilladReference(R.drawable.grillad_menu_fish,"GuillaumeG · CC-BY-SA-3.0","https://commons.wikimedia.org/wiki/File:Poisson_plantain_miondo.JPG","https://creativecommons.org/licenses/by-sa/3.0/"),
 "Soya" to GrilladReference(R.drawable.grillad_menu_soya,"Black Lyn · CC-BY-SA-4.0","https://commons.wikimedia.org/wiki/File:Flame-kissed_soya_skewers%2C_golden_dodo.jpg","https://creativecommons.org/licenses/by-sa/4.0/"),
 "Brochettes de bœuf" to GrilladReference(R.drawable.grillad_menu_soya,"Black Lyn · CC-BY-SA-4.0","https://commons.wikimedia.org/wiki/File:Flame-kissed_soya_skewers%2C_golden_dodo.jpg","https://creativecommons.org/licenses/by-sa/4.0/"),
 "Poulet braisé" to GrilladReference(R.drawable.grillad_menu_chicken,"Vickyndende · CC-BY-SA-4.0","https://commons.wikimedia.org/wiki/File:Poulet_brais%C3%A9%2C_frites_et_bi%C3%A8res..JPG","https://creativecommons.org/licenses/by-sa/4.0/"),
 "Porc braisé" to GrilladReference(R.drawable.grillad_menu_grilled_pork,"Eximiousincorp · CC-BY-SA-4.0","https://commons.wikimedia.org/wiki/File:Grilled_Pork.jpg","https://creativecommons.org/licenses/by-sa/4.0/"),
 "Brochettes de poulet" to GrilladReference(R.drawable.grillad_menu_chicken_skewers,"Benoît Prieur · CC0-1.0","https://commons.wikimedia.org/wiki/File:Brochettes_de_poulet_marin%C3%A9_en_fin_de_cuisson_au_barbecue_%28avril_2020%29.jpg","https://creativecommons.org/publicdomain/zero/1.0/"),
 "Travers de porc" to GrilladReference(R.drawable.grillad_menu_pork_ribs,"Gunawan Kartapranata · CC-BY-SA-3.0","https://commons.wikimedia.org/wiki/File:Balinese_Roasted_Pork_Ribs_-_Iga_Babi_Panggang_Bali.JPG","https://creativecommons.org/licenses/by-sa/3.0/"),
 "Omelette" to GrilladReference(R.drawable.grillad_menu_omelette,"Gaurav Dhwaj Khadka · CC-BY-SA-4.0","https://commons.wikimedia.org/wiki/File:Omelette_1.jpg","https://creativecommons.org/licenses/by-sa/4.0/")
)
internal fun grilladReference(name:String)=grilladReferencePhotos.entries.firstOrNull{grilladSearchKey(it.key)==grilladSearchKey(name)}?.value
@Composable internal fun GrilladMenuPhoto(name:String,tr:(String)->String,modifier:Modifier=Modifier.width(88.dp),photoModifier:Modifier=Modifier,heroHeight:Dp?=null,showAttribution:Boolean=true){
 val ref=grilladReference(name)
 val photoSize=if(heroHeight==null)Modifier.fillMaxWidth().aspectRatio(1.25f)else Modifier.fillMaxWidth().height(heroHeight)
 Column(modifier,horizontalAlignment=Alignment.CenterHorizontally){
  if(ref!=null){
   // Preserve the full reference photograph and existing shared-transition modifier.
   // Frame the photo without substituting a different product or hiding its provenance.
   Surface(photoSize,shape=MaterialTheme.shapes.medium,color=MaterialTheme.colorScheme.surfaceContainerHigh){
    Image(painterResource(ref.res),contentDescription=name+" · "+tr("Photo illustrative"),modifier=Modifier.fillMaxSize().then(photoModifier),contentScale=ContentScale.Fit)
   }
   if(showAttribution){
    Text(tr("Référence illustrative"),modifier=Modifier.fillMaxWidth().padding(top=4.dp),style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onSurfaceVariant,textAlign=androidx.compose.ui.text.style.TextAlign.Center)
    Text(ref.credit,modifier=Modifier.fillMaxWidth(),style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onSurfaceVariant,textAlign=androidx.compose.ui.text.style.TextAlign.Center)
   }
  }else Surface(photoSize,shape=MaterialTheme.shapes.medium,color=MaterialTheme.colorScheme.surfaceContainerHigh){
   Box(Modifier.fillMaxSize().padding(8.dp),contentAlignment=Alignment.Center){Text(tr("Photo indisponible"),style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onSurfaceVariant,textAlign=androidx.compose.ui.text.style.TextAlign.Center)}
  }
 }
}
