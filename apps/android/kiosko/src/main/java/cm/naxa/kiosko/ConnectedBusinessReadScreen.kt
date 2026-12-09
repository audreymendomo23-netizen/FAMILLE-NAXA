package cm.naxa.kiosko
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable fun ConnectedBusinessReadScreen(scope:TreasuryScope,gateway:NativeTreasuryGateway,onBack:()->Unit){
 var section by remember{mutableStateOf("products")}
 var rows by remember{mutableStateOf<NativeBusinessRecords?>(null)}
 var status by remember{mutableStateOf("")}
 var refresh by remember{mutableStateOf(0)}
 LaunchedEffect(scope,section,refresh){rows=null;status="Chargement…";try{rows=gateway.records(scope,section);status=""}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Accès ou données indisponibles."}}
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Button(onClick=onBack){Text("Retour à la trésorerie")}
  Text("Gestion métier",style=MaterialTheme.typography.headlineSmall)
  NativeBusinessPolicy.sections.forEach{(k,label)->OutlinedButton(onClick={section=k},modifier=Modifier.fillMaxWidth()){Text(label)}}
  Text(NativeBusinessPolicy.sections.getValue(section),style=MaterialTheme.typography.titleLarge)
  Button(onClick={refresh++}){Text("Actualiser")}
  Text(status)
  rows?.let{result->if(result.truncated)Text("100 premiers enregistrements uniquement");if(result.rows.isEmpty())Text("Aucun enregistrement");result.rows.forEach{row->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){row.values.forEach{Text(it)}}}}}
 }
}
