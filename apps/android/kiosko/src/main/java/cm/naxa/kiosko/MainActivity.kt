package cm.naxa.kiosko
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

class MainActivity:ComponentActivity(){
 override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState);setContent{MaterialTheme{if(BuildConfig.KIOSKO_DEMO)KioskoDemo() else ConnectedHostScreen((application as? KioskoSessionHost)?.authenticatedTreasuryGateway())}}}
}
@Composable private fun KioskoDemo(){
 var treasury by remember { mutableStateOf(Treasury(50000,50000,50000)) }
 var network by remember { mutableStateOf("OM") }
 var amount by remember { mutableStateOf("5000") }
 var message by remember { mutableStateOf("") }
 var operations by remember { mutableStateOf(0) }
 val modules=listOf("Organisation","Réseaux","Transactions","Caisse","Commerce","Stocks","Clients","Équipes","Finance","Logistique","Multisite","Alertes","Assistance","Sécurité","Parrainage","Assistant","Abonnements","Rapports")
 var tab by remember { mutableStateOf("Caisse") }
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
  Text("KIOSKO",style=MaterialTheme.typography.headlineMedium)
  Text("Démonstration locale • aucun paiement réel")
  Text("Espèces : ${treasury.cash} FCFA")
  Text("Orange Money : ${treasury.om} FCFA")
  Text("MTN MoMo : ${treasury.mtn} FCFA")
  modules.chunked(3).forEach { group -> Row(horizontalArrangement=Arrangement.spacedBy(4.dp)){group.forEach { m -> TextButton(onClick={tab=m;message=""},modifier=Modifier.weight(1f)){Text(m)} }} }
  Text(tab,style=MaterialTheme.typography.titleLarge)
  if(tab=="Caisse"||tab=="Transactions"){
   Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){Button(onClick={treasury=treasury.copy(open=!treasury.open);message=if(treasury.open)"Shift fictif ouvert" else "Shift fictif fermé"}){Text(if(treasury.open)"Clôturer" else "Ouvrir")}}
   Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=network=="OM",onClick={network="OM"},label={Text("Orange Money")});FilterChip(selected=network=="MTN",onClick={network="MTN"},label={Text("MTN MoMo")})}
   OutlinedTextField(value=amount,onValueChange={amount=it},label={Text("Montant fictif FCFA")},modifier=Modifier.fillMaxWidth())
   listOf("deposit" to "Dépôt","withdrawal" to "Retrait","supply" to "Approvisionnement").forEach{(kind,label)->Button(onClick={val r=ManualTreasury.apply(treasury,network,kind,amount.toLongOrNull()?:0);if(r.accepted){treasury=r.state;operations++};message=if(r.accepted)"Opération déclarative fictive" else "Opération refusée"},modifier=Modifier.fillMaxWidth()){Text(label)}}
  }else if(tab=="Rapports"||tab=="Finance"){Text("Opérations fictives : $operations");Text("Le principal Mobile Money n'est pas un chiffre d'affaires.")}
  else Text("Module référencé : raccordement métier natif restant.")
  Text(message);Text("Session en mémoire uniquement. Ne pas saisir de données réelles.")
 }
}
