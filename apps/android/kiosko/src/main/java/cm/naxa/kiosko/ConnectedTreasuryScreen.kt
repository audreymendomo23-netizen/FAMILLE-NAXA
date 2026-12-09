package cm.naxa.kiosko

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import java.util.UUID

// Host must supply scope from verified workspace context. No automatic demo fallback.
@Composable fun ConnectedTreasuryScreen(scope:TreasuryScope,gateway:NativeTreasuryGateway,canWrite:Boolean,onBusiness:()->Unit={},onBilling:()->Unit={}){
 key(scope){ TreasuryContent(scope,gateway,canWrite,onBusiness,onBilling) }
}
@Composable private fun TreasuryContent(scope:TreasuryScope,gateway:NativeTreasuryGateway,canWrite:Boolean,onBusiness:()->Unit,onBilling:()->Unit){
 var snapshot by remember{mutableStateOf<NativeTreasurySnapshot?>(null)}
 var pending by remember{mutableStateOf<TreasuryCommand?>(null)}
 var network by remember{mutableStateOf("OM")}
 var amount by remember{mutableStateOf("")}
 var varianceReason by remember{mutableStateOf("")}
 var busy by remember{mutableStateOf(false)}
 var status by remember{mutableStateOf("")}
 val context=LocalContext.current
 val recovery=remember(scope,gateway){NativeDurableTreasury(scope,gateway,NativeRecoveryDatabase.get(context))}
 var ready by remember{mutableStateOf(false)}
 val coroutine=rememberCoroutineScope()
 suspend fun load(){snapshot=gateway.read(scope)}
 LaunchedEffect(Unit){busy=true;try{load();pending=recovery.restore();ready=true;if(pending!=null)status="Demande précédente à confirmer"}catch(e:Exception){status="Accès ou récupération indisponible"}finally{busy=false}}
 fun submit(kind:String?){
  if(busy||!canWrite||!ready)return
  val s=snapshot?:return
  val c=pending?:run{
   val k=kind?:return;val n=if(k=="open")0L else amount.toLongOrNull()?:return
   if(k=="close"&&n!=s.cash&&varianceReason.isEmpty()){status="Sélectionnez le motif de l’écart.";return}
   TreasuryCommand(UUID.randomUUID().toString(),k,if(k=="open"||k=="close")null else network,n,s.version,if(k=="close"&&n!=s.cash)varianceReason else null).also{if(!TreasuryContract.valid(scope,it))return}
  }
  val newRequest=pending==null;busy=true
  coroutine.launch{
   try{if(newRequest){recovery.stage(c);pending=c};recovery.send(c.eventId);pending=null;snapshot=null;amount="";varianceReason="";status="Opération déclarative enregistrée";load()}
   catch(e:Exception){status="Réponse non confirmée : reprendre la même demande"}
   finally{busy=false}
  }
 }
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  Text("KIOSKO — Trésorerie",style=MaterialTheme.typography.headlineSmall)
  Button(enabled=ready&&!busy&&pending==null,onClick=onBusiness){Text("Gestion métier")}
  Button(enabled=ready&&!busy&&pending==null,onClick=onBilling){Text("Abonnement My NAXA")}
  snapshot?.let{s->Text("Espèces : ${s.cash} FCFA");Text("Orange Money : ${s.om} FCFA");Text("MTN MoMo : ${s.mtn} FCFA");Text(if(s.open)"Caisse ouverte" else "Caisse fermée")}
  Button(enabled=!busy&&pending==null,onClick={busy=true;coroutine.launch{try{load();status=""}catch(e:Exception){snapshot=null;status="Accès indisponible"}finally{busy=false}}}){Text("Actualiser")}
  if(canWrite&&snapshot!=null){
   Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){listOf("OM","MTN").forEach{n->FilterChip(selected=network==n,enabled=!busy&&pending==null,onClick={network=n},label={Text(n)})}}
   OutlinedTextField(value=amount,onValueChange={amount=it},enabled=!busy&&pending==null,label={Text("Montant FCFA")},modifier=Modifier.fillMaxWidth())
   val counted=amount.toLongOrNull();val theoretical=snapshot?.cash
   if(snapshot?.open==true&&counted!=null&&theoretical!=null&&counted in 0L..9007199254740991L&&counted!=theoretical){Text("Écart de clôture : ${counted-theoretical} FCFA. Le solde théorique reste inchangé.");listOf("count_error" to "Erreur de comptage","cash_missing" to "Espèces manquantes","cash_surplus" to "Excédent d’espèces","unrecorded_operation" to "Opération non enregistrée","investigation_pending" to "Écart à investiguer").forEach{(id,label)->FilterChip(selected=varianceReason==id,enabled=!busy&&pending==null,onClick={varianceReason=id},label={Text(label)})}}
   if(snapshot?.declarativeEnabled==true)Text("Utilisez les déclarations opérateurs dans Gestion métier.")
   val ops=if(snapshot?.open==true)listOf("deposit" to "Dépôt","withdrawal" to "Retrait","supply" to "Approvisionnement","close" to "Clôturer (montant compté)")else listOf("open" to "Ouvrir")
   ops.filter{snapshot?.declarativeEnabled!=true||it.first in listOf("open","close")}.forEach{(k,l)->Button(enabled=!busy&&pending==null,onClick={submit(k)},modifier=Modifier.fillMaxWidth()){Text(l)}}
   if(pending!=null)Button(enabled=!busy,onClick={submit(null)}){Text("Reprendre la même demande")}
  }
  if(!ready&&!busy)Button(onClick={busy=true;coroutine.launch{try{load();pending=recovery.restore();ready=true;status=if(pending!=null)"Demande précédente à confirmer" else ""}catch(e:Exception){status="Récupération indisponible"}finally{busy=false}}}){Text("Réessayer la récupération sécurisée")}
  Text(status);Text("Aucun paiement opérateur confirmé.")
 }
}
