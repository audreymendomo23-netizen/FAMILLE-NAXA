package cm.naxa.kiosko
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import java.util.UUID

@Composable fun ConnectedBusinessReadScreen(scope:TreasuryScope,gateway:NativeTreasuryGateway,canWrite:Boolean,onBack:()->Unit){
 var section by remember{mutableStateOf("products")}
 var rows by remember{mutableStateOf<NativeBusinessRecords?>(null)}
 var status by remember{mutableStateOf("")}
 var refresh by remember{mutableStateOf(0)}
 var input by remember{mutableStateOf<Map<String,String>>(emptyMap())}
 var pending by remember{mutableStateOf<BusinessWrite?>(null)}
 var busy by remember{mutableStateOf(false)}
 val coroutine=rememberCoroutineScope()
 val op=NativeBusinessWritePolicy.sections[section]
 fun submit(){if(busy||!canWrite||op==null)return;val c=try{pending?:NativeBusinessWritePolicy.prepare(op,UUID.randomUUID().toString(),input)}catch(e:Exception){status="Vérifiez les champs";return};pending=c;busy=true;coroutine.launch{try{gateway.writeBusiness(scope,c);pending=null;input=emptyMap();status="Enregistrement déclaré";refresh++}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Réponse non confirmée. Reprendre la même demande."}finally{busy=false}}}
 LaunchedEffect(scope,section,refresh){rows=null;status="Chargement…";try{rows=gateway.records(scope,section);status=""}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Accès ou données indisponibles."}}
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Button(enabled=!busy&&pending==null,onClick=onBack){Text("Retour à la trésorerie")}
  Text("Gestion métier",style=MaterialTheme.typography.headlineSmall)
  NativeBusinessPolicy.sections.forEach{(k,label)->OutlinedButton(enabled=!busy&&pending==null,onClick={section=k;input=emptyMap()},modifier=Modifier.fillMaxWidth()){Text(label)}}
  Text(NativeBusinessPolicy.sections.getValue(section),style=MaterialTheme.typography.titleLarge)
  Button(enabled=!busy&&pending==null,onClick={refresh++}){Text("Actualiser")}
  if(canWrite&&op!=null&&rows!=null){
   NativeBusinessWritePolicy.fields.getValue(op).forEach{k->OutlinedTextField(value=input[k]?:"",onValueChange={input=input+(k to it)},enabled=!busy&&pending==null,label={Text(mapOf("p_name" to "Nom","p_sku" to "Référence article","p_price" to "Prix FCFA","p_limit" to "Plafond FCFA","p_reference" to "Référence","p_amount" to "Montant FCFA","p_category" to "Catégorie (rent, utilities, staff, transport, other)","p_network" to "Réseau (OM ou MTN)")[k]?:k)},modifier=Modifier.fillMaxWidth())}
   Button(enabled=!busy,onClick={submit()}){Text(if(pending==null)"Enregistrer" else "Reprendre la même demande")}
  }
  Text(status)
  rows?.let{result->if(result.truncated)Text("100 premiers enregistrements uniquement");if(result.rows.isEmpty())Text("Aucun enregistrement");result.rows.forEach{row->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){row.values.forEach{Text(it)}}}}}
 }
}
