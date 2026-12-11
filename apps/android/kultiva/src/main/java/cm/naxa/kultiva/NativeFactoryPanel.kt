package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
private fun factoryId()=UUID.randomUUID().toString()
@Composable fun NativeFactoryPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var product by rememberSaveable{mutableStateOf("")};var input by rememberSaveable{mutableStateOf("")};var output by rememberSaveable{mutableStateOf("")};var reference by rememberSaveable{mutableStateOf("")}
 var date by rememberSaveable{mutableStateOf(java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(java.util.Date()))}
 var location by rememberSaveable{mutableStateOf("")};var storageQty by rememberSaveable{mutableStateOf("")};var confirmStorage by rememberSaveable{mutableStateOf(false)}
 var lossReason by rememberSaveable{mutableStateOf("")};var temp by rememberSaveable{mutableStateOf("")}
 var coldObserver by rememberSaveable{mutableStateOf("")};var coldEvidence by rememberSaveable{mutableStateOf("")}
 Column(verticalArrangement=Arrangement.spacedBy(4.dp)){
  Text("Transformation et chaîne du froid",style=MaterialTheme.typography.titleLarge);Text("Contrôles déclaratifs locaux, sans certification sanitaire.")
  OutlinedTextField(product,{product=it.take(120)},label={Text("Produit transformé")})
  OutlinedTextField(input,{input=it.take(16)},label={Text("Entrée (g)")})
  OutlinedTextField(output,{output=it.take(16)},label={Text("Sortie (g)")})
  OutlinedTextField(reference,{reference=it.take(120)},label={Text("Référence du contrôle")})
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")})
  OutlinedTextField(temp,{temp=it.take(6)},label={Text("Température (dixièmes °C)")})
  Text("Entreposage local · capacité physique non vérifiée")
  OutlinedTextField(location,{location=it.take(120)},label={Text("Emplacement déclaré")});OutlinedTextField(storageQty,{storageQty=it.take(16)},label={Text("Quantité à entreposer ou compter (g)")})
  Row{Checkbox(checked=confirmStorage,onCheckedChange={confirmStorage=it});Text("Confirmer le mouvement ou comptage")}
  OutlinedTextField(lossReason,{lossReason=it.take(120)},label={Text("Motif de perte")})
  OutlinedTextField(coldObserver,{coldObserver=it.take(120)},label={Text("Alias observateur température")});OutlinedTextField(coldEvidence,{coldEvidence=it.take(120)},label={Text("Référence du relevé")})
  fun warehouse(kind:String,id:String,version:Int){submit(FarmCommand(factoryId(),kind,farmId,id,name=location,date=date,reference=reference,studioValue=storageQty.toLongOrNull()?:-1,structure="confirmed",expectedVersion=version));confirmStorage=false}
  OutlinedButton(enabled=enabled&&confirmStorage,onClick={warehouse("factory.warehouse.create",factoryId(),0)}){Text("Déclarer un magasin alimentaire et sa capacité")}
  s.nativeFoodWarehouses.filter{it.farmId==farmId}.forEach{w->val used=NativeFactory.warehouseUsed(s,farmId,w.name);Text(w.name+" · "+used+"/"+w.capacityG+" g");OutlinedButton(enabled=enabled&&confirmStorage,onClick={warehouse("factory.warehouse.resize",w.id,w.version)}){Text("Modifier capacité "+w.name)}}
  fun store(kind:String,source:String){submit(FarmCommand(factoryId(),"factory.storage.in",farmId,factoryId(),type=kind,lotId=source,name=location,date=date,reference=reference,studioValue=storageQty.toLongOrNull()?:-1,structure="confirmed"));confirmStorage=false}
  s.events.filter{it.farmId==farmId&&it.type=="harvest"&&(Commerce.availableLot(s,farmId,it.id)?:0)>0}.forEach{h->OutlinedButton(enabled=enabled&&confirmStorage,onClick={store("harvest",h.id)}){Text("Entreposer "+h.note)}}
  s.nativeBatches.filter{it.farmId==farmId}.forEach{b->OutlinedButton(enabled=enabled&&confirmStorage,onClick={store("batch",b.id)}){Text("Entreposer "+b.product)}}
  s.nativeFoodStorage.filter{it.farmId==farmId}.forEach{x->
   val blocked=NativeFactory.storageBlocked(s,x);Text(x.location+" · "+x.remainingG+" g · "+(if(blocked)"sortie bloquée" else "sortie possible"))
   x.history.filter{it.type=="count"}.forEach{Text(it.date+" · comptage "+it.quantityG+" g · écart "+it.differenceG+" g · "+it.reference)}
   x.history.filter{it.type=="temperature"}.forEach{h->Text(h.date+" · "+((h.temperatureDeciC?:0L)/10.0)+" °C · "+h.observer+" · "+h.evidenceReference+" · "+h.reference+" · conformité non évaluée")}
   if(x.remainingG>0)OutlinedButton(enabled=enabled&&confirmStorage,onClick={submit(FarmCommand(factoryId(),"factory.storage.temperature",farmId,x.id,date=date,reference=reference,name=coldObserver,offerId=coldEvidence,studioSecond=temp.toLongOrNull()?:Long.MIN_VALUE,structure="confirmed",expectedVersion=x.version));confirmStorage=false}){Text("Consigner température du lot "+x.location)}
   val last=x.history.lastOrNull()
   if(x.remainingG>0)NativeConservationIncidentPanel(x,farmId,date,reference,enabled&&confirmStorage){command->submit(command);confirmStorage=false}
   if(x.collectionStopId!=null&&x.quarantine&&x.remainingG>0)NativeReceiptQualityPanel(x,farmId,date,reference,enabled&&confirmStorage){command->submit(command);confirmStorage=false}
   if(last?.type=="count"&&(last.differenceG?:0)<0)OutlinedButton(enabled=enabled&&confirmStorage,onClick={submit(FarmCommand(factoryId(),"factory.storage.approveLoss",farmId,x.id,name=lossReason,offerId=last.reference,date=date,reference=reference,structure="confirmed",expectedVersion=x.version));confirmStorage=false}){Text("Approuver la perte déclarée")}
   if(last?.type=="count"&&(last.differenceG?:0)>0)Text("Surplus à investiguer : aucune création de stock.")
   x.history.filter{it.type=="loss"}.forEach{loss->val status=NativeFactory.lossLedgerStatus(s,x,loss);Text("Perte "+loss.quantityG+" g · "+status)
    if(status=="unvalued")s.ledgerEntries.filter{e->e.farmId==farmId&&e.reversalOf==null&&e.date>=loss.date&&s.outbox.any{it.kind=="ledger.post"&&it.farmId==farmId&&it.entityId==e.id}&&s.ledgerEntries.none{it.farmId==farmId&&it.reversalOf==e.id}&&s.nativeFoodStorage.none{r->r.farmId==farmId&&r.history.any{h->h.type=="loss_link"&&h.ledgerId==e.id}}}.forEach{e->OutlinedButton(enabled=enabled&&confirmStorage,onClick={submit(FarmCommand(factoryId(),"factory.storage.linkLoss",farmId,x.id,plotId=e.id,offerId=loss.reference,date=date,reference=reference,structure="confirmed",expectedVersion=x.version));confirmStorage=false}){Text("Rapprocher "+e.reference+" · "+e.amountXaf+" FCFA")}}
   }
   fun record(kind:String){submit(FarmCommand(factoryId(),kind,farmId,x.id,date=date,reference=reference,studioValue=storageQty.toLongOrNull()?:-1,structure="confirmed",expectedVersion=x.version));confirmStorage=false}
   OutlinedButton(enabled=enabled&&confirmStorage,onClick={record("factory.storage.count")}){Text("Consigner un inventaire sans correction")}
   if(!blocked&&x.remainingG>0)OutlinedButton(enabled=enabled&&confirmStorage,onClick={record("factory.storage.out")}){Text("Sortir vers stock disponible")}
  }
  s.events.filter{it.farmId==farmId&&it.type=="harvest"&&(Commerce.availableLot(s,farmId,it.id)?:0)>0}.forEach{h->Text(h.note+" · "+Commerce.availableLot(s,farmId,h.id)+" g disponibles");Button(enabled=enabled,onClick={submit(FarmCommand(factoryId(),"factory.batch.create",farmId,factoryId(),name=product,lotId=h.id,date=date,reference=reference,studioValue=input.toLongOrNull()?:-1L,studioSecond=output.toLongOrNull()?:-1L))}){Text("Transformer ce lot")}}
  s.nativeBatches.filter{it.farmId==farmId}.forEach{b->
   Text(b.product+" · "+b.outputG+" g · pertes "+(b.inputG-b.outputG)+" g · "+b.quality)
   if(b.quality=="held")listOf("released_declared" to "Déclarer la libération","rejected" to "Rejeter").forEach{(v,l)->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(factoryId(),"factory.batch.review",farmId,b.id,date=date,type=v,reference=reference,expectedVersion=b.version))}){Text(l)}}
   if(b.quality=="released_declared")OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(factoryId(),"factory.batch.hold",farmId,b.id,date=date,reference=reference,expectedVersion=b.version))}){Text("Remettre en quarantaine")}
   Button(enabled=enabled,onClick={submit(FarmCommand(factoryId(),"factory.cold.record",farmId,factoryId(),plotId=b.id,date=date,reference=reference,studioValue=temp.toLongOrNull()?:Long.MIN_VALUE))}){Text("Consigner la température")}
   s.nativeCold.filter{it.farmId==farmId&&it.batchId==b.id}.forEach{Text(it.date+" · "+it.temperatureDeciC/10.0+" °C · conformité non évaluée")}
  }
 }
}

@Composable private fun NativeReceiptQualityPanel(x:NativeFoodStorage,farmId:String,date:String,reference:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var actor by rememberSaveable(x.id){mutableStateOf("")};var evidence by rememberSaveable(x.id){mutableStateOf("")};var reason by rememberSaveable(x.id){mutableStateOf("")}
 Text("Contrôle qualité déclaré · aucune certification sanitaire")
 OutlinedTextField(actor,{actor=it.take(120)},label={Text("Alias contrôleur / approbateur")});OutlinedTextField(evidence,{evidence=it.take(120)},label={Text("Référence preuve externe")});OutlinedTextField(reason,{reason=it.take(120)},label={Text("Observations ou motif")})
 listOf("acceptable_declared" to "Déclarer contrôle acceptable","rejected_declared" to "Déclarer contrôle rejeté").forEach{(v,title)->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(factoryId(),"factory.storage.inspect",farmId,x.id,type=v,name=actor,offerId=evidence,buyerAlias=reason,date=date,reference=reference,studioValue=x.remainingG,structure="confirmed",expectedVersion=x.version))}){Text(title)}}
 val review=x.history.lastOrNull()
 if(x.sourceKind=="harvest"&&review?.type=="quality_inspection"&&review.decision=="acceptable_declared")OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(factoryId(),"factory.storage.releaseReturn",farmId,x.id,name=actor,offerId=review.reference,buyerAlias=reason,date=date,reference=reference,structure="confirmed",expectedVersion=x.version))}){Text("Lever localement l’isolement du retour")}
 if(x.sourceKind=="collection")Text("Stock tiers bloqué : transfert de propriété et autorisation non établis.")
}

@Composable private fun NativeConservationIncidentPanel(x:NativeFoodStorage,farmId:String,date:String,reference:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var actor by rememberSaveable(x.id){mutableStateOf("")};var evidence by rememberSaveable(x.id){mutableStateOf("")};var reason by rememberSaveable(x.id){mutableStateOf("")}
 val incident=NativeFactory.activeIncident(x);val last=x.history.lastOrNull();val temperatures=x.history.filter{it.type=="temperature"}
 x.history.filter{it.type.startsWith("conservation_")}.forEach{Text(it.date+" · "+it.type+" · "+it.reference+" · "+it.reason+" · "+it.evidenceReference)}
 if(temperatures.isNotEmpty()){
  Text("Incidents de conservation · blocage local, aucune certification")
  OutlinedTextField(actor,{actor=it.take(120)},label={Text("Alias responsable")});OutlinedTextField(evidence,{evidence=it.take(120)},label={Text("Référence preuve")});OutlinedTextField(reason,{reason=it.take(120)},label={Text("Motif / constat")})
  fun command(kind:String,link:String,decision:String="",incidentRef:String=""){submit(FarmCommand(factoryId(),kind,farmId,x.id,name=actor,plotId=evidence,buyerAlias=reason,offerId=link,lotId=incidentRef,type=decision,date=date,reference=reference,structure="confirmed",expectedVersion=x.version))}
  if(incident==null)temperatures.filter{h->x.history.none{it.type=="conservation_incident"&&it.temperatureReference==h.reference}}.forEach{h->OutlinedButton(enabled=enabled,onClick={command("factory.storage.incident",h.reference)}){Text("Déclarer incident · "+h.reference)}}
  else{
   Text("Incident actif "+incident.reference+" · sortie bloquée")
   temperatures.filter{x.history.indexOf(it)>x.history.indexOf(incident)}.forEach{h->listOf("maintain_hold" to "Maintenir le blocage","reviewed_declared" to "Revue déclarée favorable").forEach{(v,label)->OutlinedButton(enabled=enabled,onClick={command("factory.storage.incidentReview",h.reference,v,incident.reference)}){Text(label+" · "+h.reference)}}}
   if(last?.type=="conservation_review"&&last.decision=="reviewed_declared")OutlinedButton(enabled=enabled,onClick={command("factory.storage.incidentClose",last.reference,incidentRef=incident.reference)}){Text("Clôturer le blocage conservatoire local")}
  }
 }
}
