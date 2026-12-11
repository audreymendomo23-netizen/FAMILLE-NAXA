package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
private fun transportId()=UUID.randomUUID().toString()
@Composable fun NativeLogisticsPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var alias by rememberSaveable{mutableStateOf("")};var capacity by rememberSaveable{mutableStateOf("")};var reference by rememberSaveable{mutableStateOf("")}
 var plannedDate by rememberSaveable{mutableStateOf("")};var confirmReassign by rememberSaveable{mutableStateOf(false)}
 var date by rememberSaveable{mutableStateOf(java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(java.util.Date()))}
 Column(verticalArrangement=Arrangement.spacedBy(4.dp)){
 Text("Logistique et transport",style=MaterialTheme.typography.titleLarge);Text("Transport déclaré localement, aucun prestataire notifié.")
 OutlinedTextField(alias,{alias=it.take(120)},label={Text("Alias du transporteur")})
 OutlinedTextField(capacity,{capacity=it.take(16)},label={Text("Capacité (g)")})
 OutlinedTextField(reference,{reference=it.take(120)},label={Text("Référence du mouvement")})
 OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")})
 s.orders.filter{it.farmId==farmId&&it.state in setOf("reserved","partial")}.forEach{o->Text(o.buyerAlias+" · "+(o.quantityG-Commerce.deliveredG(o))+" g restants");Button(enabled=enabled,onClick={submit(FarmCommand(transportId(),"logistics.create",farmId,transportId(),plotId=o.id,name=alias,date=date,studioValue=capacity.toLongOrNull()?:-1,reference=reference))}){Text("Planifier le transport")}}
 OutlinedTextField(plannedDate,{plannedDate=it.take(10)},label={Text("Nouvelle date prévue AAAA-MM-JJ")})
 Row{Checkbox(checked=confirmReassign,onCheckedChange={confirmReassign=it});Text("Confirmer la réaffectation locale")}
 s.nativeTransports.filter{it.farmId==farmId}.forEach{x->
 if(x.status=="planned")OutlinedButton(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.reassign",farmId,x.id,name=alias,studioValue=capacity.toLongOrNull()?:-1,date=date,crop=plannedDate,reference=reference,structure="confirmed",expectedVersion=x.version));confirmReassign=false}){Text("Réaffecter "+x.carrierAlias)}
 x.reassignments.forEach{Text(it.date+" · "+it.previousCarrier+" → "+it.carrier+" · "+it.reference+" · réaffectation locale")}
 Text(x.carrierAlias+" · "+x.capacityG+" g · "+x.status)
 val actions=when(x.status){"planned"->listOf("dispatched" to "Déclarer le départ","cancelled" to "Annuler");"dispatched"->listOf("received" to "Déclarer la réception","returned" to "Déclarer le retour");else->emptyList()}
 actions.forEach{(v,l)->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(transportId(),"logistics.step",farmId,x.id,date=date,type=v,reference=reference,expectedVersion=x.version))}){Text(l)}}
 x.history.forEach{Text(it.date+" · "+it.status+" · "+it.reference)}
 }
 }
}
