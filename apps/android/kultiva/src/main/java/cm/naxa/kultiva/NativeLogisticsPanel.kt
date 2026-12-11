package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.LocationManager
import androidx.core.os.CancellationSignal
private fun transportId()=UUID.randomUUID().toString()
@Composable fun NativeLogisticsPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var alias by rememberSaveable{mutableStateOf("")};var capacity by rememberSaveable{mutableStateOf("")};var reference by rememberSaveable{mutableStateOf("")}
 var routeQty by rememberSaveable{mutableStateOf("")};var lat by rememberSaveable{mutableStateOf("")};var lon by rememberSaveable{mutableStateOf("")};var consentRef by rememberSaveable{mutableStateOf("")};var consent by rememberSaveable{mutableStateOf(false)};var gpsDeclared by rememberSaveable{mutableStateOf(false)};var skipReason by rememberSaveable{mutableStateOf("")}
 var accuracy by remember{mutableStateOf<Long?>(null)};var positionMessage by remember{mutableStateOf("")};var locating by remember{mutableStateOf(false)}
 val context=LocalContext.current;val cancellation=remember{mutableStateOf<CancellationSignal?>(null)}
 DisposableEffect(Unit){onDispose{cancellation.value?.cancel()}}
 fun locate(){
  if(!consent){positionMessage="Consentement du site requis.";return}
  if(ContextCompat.checkSelfPermission(context,Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){positionMessage="Position précise non autorisée ; saisie manuelle possible.";return}
  val manager=context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
  if(manager==null){positionMessage="Position indisponible.";return}
  cancellation.value?.cancel();val signal=CancellationSignal();cancellation.value=signal;locating=true;accuracy=null
  try{LocationManagerCompat.getCurrentLocation(manager,LocationManager.GPS_PROVIDER,signal,ContextCompat.getMainExecutor(context)){p->
   if(cancellation.value===signal&&!signal.isCanceled){locating=false;cancellation.value=null
    if(consent&&p!=null&&p.hasAccuracy()&&p.accuracy.isFinite()&&p.accuracy in 0f..100000f){lat=p.latitude.toString();lon=p.longitude.toString();accuracy=kotlin.math.ceil(p.accuracy.toDouble()).toLong().coerceAtLeast(1L);positionMessage="Position obtenue · précision estimée "+accuracy+" m"}
    else positionMessage="Position indisponible ; saisie manuelle possible."}
  }}catch(_:Exception){locating=false;cancellation.value=null;positionMessage="Position indisponible ; saisie manuelle possible."}
 }
 val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){locate()}
 var handoverBy by rememberSaveable{mutableStateOf("")};var custodian by rememberSaveable{mutableStateOf("")};var recipient by rememberSaveable{mutableStateOf("")}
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
 OutlinedTextField(lat,{lat=it.take(20);accuracy=null;cancellation.value?.cancel();cancellation.value=null;locating=false},label={Text("Latitude décimale")});OutlinedTextField(lon,{lon=it.take(20);accuracy=null;cancellation.value?.cancel();cancellation.value=null;locating=false},label={Text("Longitude décimale")})
 OutlinedTextField(consentRef,{consentRef=it.take(120)},label={Text("Référence consentement")});Row{Checkbox(checked=consent,onCheckedChange={consent=it;if(!it){accuracy=null;cancellation.value?.cancel();cancellation.value=null;locating=false}});Text("Consentement du site déclaré")};Row{Checkbox(checked=gpsDeclared,onCheckedChange={gpsDeclared=it});Text("Coordonnées GPS déclarées (non vérifiées)")}
 OutlinedButton(enabled=enabled&&consent&&!locating,onClick={if(ContextCompat.checkSelfPermission(context,Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED)locate()else permission.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION))}){Text("Utiliser ma position actuelle")}
 if(locating)OutlinedButton(onClick={cancellation.value?.cancel();cancellation.value=null;locating=false;positionMessage="Capture annulée"}){Text("Annuler la capture")}
 if(positionMessage.isNotBlank())Text(positionMessage)
 OutlinedTextField(handoverBy,{handoverBy=it.take(120)},label={Text("Alias remettant")});OutlinedTextField(custodian,{custodian=it.take(120)},label={Text("Alias responsable du transport")});OutlinedTextField(recipient,{recipient=it.take(120)},label={Text("Alias destinataire")})
 OutlinedTextField(skipReason,{skipReason=it.take(120)},label={Text("Motif de non-visite")})
 fun micro(v:String,limit:Double):Long{val n=v.toDoubleOrNull()?:return Long.MIN_VALUE;return if(n.isFinite()&&kotlin.math.abs(n)<=limit)kotlin.math.round(n*1000000).toLong()else Long.MIN_VALUE}
 Button(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.route.create",farmId,transportId(),name=alias,crop=plannedDate,date=date,reference=reference,studioValue=capacity.toLongOrNull()?:-1,structure="confirmed"));confirmReassign=false}){Text("Créer une tournée")}
 s.nativeCollectionRoutes.filter{it.farmId==farmId}.forEach{r->
  Text(r.carrier+" · "+r.status+" · "+NativeLogistics.plannedG(r)+"/"+r.capacityG+" g")
  r.stops.forEach{Text((s.farms.find{f->f.id==it.sourceFarmId}?.name?:it.sourceFarmId)+" · "+it.quantityG+" g · "+it.status+" · "+it.latitudeE6/1e6+", "+it.longitudeE6/1e6)}
  fun step(to:String){submit(FarmCommand(transportId(),"logistics.route.step",farmId,r.id,type=to,date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}
  if(r.status=="planned"){
   s.events.filter{it.type=="harvest"&&it.unit=="g"}.forEach{h->OutlinedButton(enabled=enabled&&confirmReassign&&consent,onClick={submit(FarmCommand(transportId(),"logistics.route.add",farmId,r.id,plotId=h.farmId,lotId=h.id,quantity=routeQty.toLongOrNull(),studioValue=micro(lat,90.0),studioSecond=micro(lon,180.0),type=if(accuracy!=null)"device_position" else if(gpsDeclared)"gps_declared" else "manual",locationAccuracyM=accuracy,buyerAlias=consentRef,careSpread="consented",date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false;consent=false;accuracy=null;cancellation.value?.cancel();cancellation.value=null;locating=false}){Text("Ajouter "+(s.farms.find{it.id==h.farmId}?.name?:h.farmId)+" · "+h.note)}}
   if(r.stops.size>=3)OutlinedButton(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.route.optimize",farmId,r.id,date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}){Text("Suggérer un ordre de proximité")}
   OutlinedButton(enabled=enabled&&confirmReassign,onClick={step("started")}){Text("Démarrer la tournée")};OutlinedButton(enabled=enabled&&confirmReassign,onClick={step("cancelled")}){Text("Annuler la tournée")}
  }
  if(r.status=="started")r.stops.filter{it.status=="visited"}.forEach{stop->
   if(stop.collectedG==null)OutlinedButton(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.route.pickup",farmId,r.id,offerId=stop.id,name=handoverBy,buyerAlias=custodian,quantity=routeQty.toLongOrNull(),date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}){Text("Déclarer prise en charge "+stop.lotId)}
   else{Text(stop.collectedG.toString()+" g · "+stop.custody);if(stop.custody=="in_transit")OutlinedButton(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.route.handover",farmId,r.id,offerId=stop.id,name=recipient,quantity=(stop.collectedG?:0L)-stop.returnedG,date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}){Text("Déclarer la remise intégrale "+stop.lotId)}}
  }
  r.stops.forEach{stop->
   if(r.status=="started"&&stop.custody=="in_transit")OutlinedButton(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),"logistics.route.quarantine",farmId,r.id,offerId=stop.id,name=skipReason,date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}){Text("Isoler en quarantaine")}
   val returning=r.status=="started"&&stop.custody in setOf("in_transit","quarantined_transit")
   val receiving=r.status in setOf("started","closed")&&stop.custody=="handed_over_declared"
   if(returning||receiving){
    Text("Reliquat à traiter : "+(if(returning)(stop.collectedG?:0L)-stop.returnedG else NativeLogistics.receiptRemaining(r,stop))+" g ; saisir la quantité de la tranche")
    val warehouses=s.nativeFoodWarehouses.filter{!returning||it.farmId==stop.sourceFarmId}
    if(warehouses.isEmpty())Text("Déclarer un magasin alimentaire avant réception.")
    warehouses.forEach{w->OutlinedButton(enabled=enabled&&confirmReassign,onClick={submit(FarmCommand(transportId(),if(returning)"logistics.route.return" else "logistics.route.receive",farmId,r.id,offerId=stop.id,plotId=w.farmId,lotId=w.id,quantity=routeQty.toLongOrNull(),name=recipient,buyerAlias=skipReason,date=date,reference=reference,structure="confirmed",expectedVersion=r.version));confirmReassign=false}){Text((if(returning)"Retour vers " else "Réception à ")+(s.farms.find{it.id==w.farmId}?.name?:w.farmId)+" · "+w.name)}}
   }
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
