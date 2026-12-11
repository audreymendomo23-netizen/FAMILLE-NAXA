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
 var routeQty by rememberSaveable{mutableStateOf("")};var lat by rememberSaveable{mutableStateOf("")};var lon by rememberSaveable{mutableStateOf("")};var consentRef by rememberSaveable{mutableStateOf("")};var consent by rememberSaveable{mutableStateOf(false)};var gpsDeclared by rememberSaveable{mutableStateOf(false)};var skipReason by rememberSaveable{mutableStateOf("")}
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
 Text("Tournées locales multi-exploitations · aucune collecte physique confirmée")
 OutlinedTextField(routeQty,{routeQty=it.take(16)},label={Text("Quantité prévue (g)")})
 OutlinedTextField(lat,{lat=it.take(20)},label={Text("Latitude décimale")});OutlinedTextField(lon,{lon=it.take(20)},label={Text("Longitude décimale")})
 OutlinedTextField(consentRef,{consentRef=it.take(120)},label={Text("Référence consentement")});Row{Checkbox(checked=consent,onCheckedChange={consent=it});Text("Consentement du site déclaré")};Row{Checkbox(checked=gpsDeclared,onCheckedChange={gpsDeclared=it});Text("Coordonnées GPS déclarées (non vérifiées)")}
 OutlinedTextField(skipReason,{skipReason=it.take(120)},label={Text("Motif de non-visite")})
 fun micro(v:String,limit:Double):Long{val n=v.toDoubleOrNull()?:return Long.MIN_VALUE;return if(n.isFinite()&&kotlin.math.abs(n)<=limit)kotlin.math.round(n*1000000).toLong()else Long.MIN_VALUE}
 Button(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.route.create",farmId,transportId(),name=alias,crop=plannedDate,date=date,reference=reference,studioValue=capacity.toLongOrNull()?:-1,structure="confirmed"));confirmReassign=false}){Text("Créer une tournée")}
 s.nativeCollectionRoutes.filter{it.farmId==farmId}.forEach{r->
  Text(r.carrier+" · "+r.status+" · "+NativeLogistics.plannedG(r)+"/"+r.capacityG+" g")
  r.stops.forEach{Text((s.farms.find{f->f.id==it.sourceFarmId}?.name?:it.sourceFarmId)+" · "+it.quantityG+" g · "+it.status+" · "+it.latitudeE6/1e6+", "+it.longitudeE6/1e6)}
  fun step(to:String){submit(FarmCommand(transportId(),"logistics.route.step",farmId,r.id,type=to,date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}
  if(r.status=="planned"){
   s.events.filter{it.type=="harvest"&&it.unit=="g"}.forEach{h->OutlinedButton(enabled=enabled&&confirmReassign&&consent,onClick={submit(FarmCommand(transportId(),"logistics.route.add",farmId,r.id,plotId=h.farmId,lotId=h.id,quantity=routeQty.toLongOrNull(),studioValue=micro(lat,90.0),studioSecond=micro(lon,180.0),type=if(gpsDeclared)"gps_declared" else "manual",buyerAlias=consentRef,careSpread="consented",date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false;consent=false}){Text("Ajouter "+(s.farms.find{it.id==h.farmId}?.name?:h.farmId)+" · "+h.note)}}
   OutlinedButton(enabled=enabled&&confirmReassign,onClick={step("started")}){Text("Démarrer la tournée")};OutlinedButton(enabled=enabled&&confirmReassign,onClick={step("cancelled")}){Text("Annuler la tournée")}
  }
  if(r.status=="started"){val next=r.stops.firstOrNull{it.status=="planned"};if(next==null)OutlinedButton(enabled=enabled&&confirmReassign,onClick={step("closed")}){Text("Clôturer la tournée")}else listOf("visited" to "Déclarer la visite","skipped" to "Déclarer non visité").forEach{(v,title)->OutlinedButton(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.route.visit",farmId,r.id,type=v,offerId=next.id,name=skipReason,date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}){Text(title)}}}
 }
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
