package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
internal object BootikProfilePresentation {
 private val names=mapOf("boutique" to "Boutique","superette" to "Supérette","poissonnerie" to "Poissonnerie","boulangerie" to "Boulangerie","shopping" to "Shopping","alimentation" to "Alimentation","cave" to "Cave","quincaillerie" to "Quincaillerie","parfumerie" to "Parfumerie","boucherie" to "Boucherie","ferme" to "Ferme","depot_gaz" to "Dépôt de gaz","supermarche" to "Supermarché","brocante" to "Brocante","boissons_brasseries" to "Boissons et brasseries","gaz_energie" to "Gaz et énergie","alimentaire_fmcg" to "Alimentaire FMCG","frais_surgeles" to "Frais et surgelés","hygiene_entretien" to "Hygiène et entretien","beaute_soins" to "Beauté et soins","importateur_marques" to "Importateurs","agro_intrants" to "Agro-intrants")
 fun label(code:String)=names[code]?:code
 fun recognized(code:String,universe:String)=when(universe){"retailer"->cm.naxa.bootik.domain.RetailProfileCode.fromCode(code)!=null;"distributor"->cm.naxa.bootik.domain.DistributorProfileCode.fromCode(code)!=null;else->false}
}
@Composable internal fun BootikActivityCard(name:String,code:String,selected:Boolean=false,onSelect:(()->Unit)?=null,enabled:Boolean=true){
 Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=if(selected)MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant)){
  Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(5.dp)){
   Text(name,style=MaterialTheme.typography.titleMedium);Text(BootikProfilePresentation.label(code),style=MaterialTheme.typography.labelLarge)
   BootikAccountCatalog.stockFocus(code)?.let{Text(it,style=MaterialTheme.typography.bodyMedium)}
   if(onSelect!=null)OutlinedButton(onClick=onSelect,enabled=enabled){Text(if(selected)"Activité sélectionnée" else "Ouvrir le pilotage")}
  }
 }
}
