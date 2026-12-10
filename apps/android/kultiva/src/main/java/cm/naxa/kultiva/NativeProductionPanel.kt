package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeProductionPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var confirmed by rememberSaveable{mutableStateOf(false)}
 var status by rememberSaveable{mutableStateOf("search")};var variety by rememberSaveable{mutableStateOf("")};var supplier by rememberSaveable{mutableStateOf("")};var seedLot by rememberSaveable{mutableStateOf("")};var expiry by rememberSaveable{mutableStateOf("")};var nextCrop by rememberSaveable{mutableStateOf("")};var action by rememberSaveable{mutableStateOf("rotation")}
 var points by rememberSaveable{mutableStateOf("")};var boundarySource by rememberSaveable{mutableStateOf("manual")};var docKind by rememberSaveable{mutableStateOf("lease")};var docAlias by rememberSaveable{mutableStateOf("")};var docExpiry by rememberSaveable{mutableStateOf("")}
 var zone by rememberSaveable{mutableStateOf("")};var species by rememberSaveable{mutableStateOf("")};var qty by rememberSaveable{mutableStateOf("")};var ice by rememberSaveable{mutableStateOf("")};var temp by rememberSaveable{mutableStateOf("")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Foncier, semences, rotations et pêche",style=MaterialTheme.typography.titleLarge)
  Text("Déclarations locales, aucune certification foncière, semencière ou sanitaire.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")})
  Row{Checkbox(confirmed,{confirmed=it});Text("Confirmer la déclaration")}
  listOf("owned" to "Possédé","rent" to "Location","partner" to "Partenariat","search" to "Recherche").forEach{(v,l)->OutlinedButton(onClick={status=v}){Text((if(status==v)"✓ " else "")+l)}}
  OutlinedTextField(variety,{variety=it.take(120)},label={Text("Variété")});OutlinedTextField(supplier,{supplier=it.take(120)},label={Text("Fournisseur")});OutlinedTextField(seedLot,{seedLot=it.take(120)},label={Text("Lot semences")});OutlinedTextField(expiry,{expiry=it.take(10)},label={Text("Échéance semences")})
  OutlinedTextField(nextCrop,{nextCrop=it.take(120)},label={Text("Culture suivante")})
  listOf("rotation" to "Rotation","compost" to "Compost","agroforestry" to "Agroforesterie","erosion" to "Érosion").forEach{(v,l)->OutlinedButton(onClick={action=v}){Text((if(action==v)"✓ " else "")+l)}}
  OutlinedTextField(points,{points=it.take(20000)},label={Text("Coordonnées JSON [[longitude,latitude],…]")})
  listOf("manual" to "Manuelles","gps_declared" to "GPS déclaré").forEach{(v,l)->OutlinedButton(onClick={boundarySource=v}){Text((if(boundarySource==v)"✓ " else "")+l)}}
  OutlinedTextField(docAlias,{docAlias=it.take(120)},label={Text("Alias du justificatif (sans données sensibles)")});OutlinedTextField(docExpiry,{docExpiry=it.take(10)},label={Text("Validité du justificatif")})
  listOf("title" to "Titre déclaré","lease" to "Bail","partnership" to "Partenariat","other" to "Autre").forEach{(v,l)->OutlinedButton(onClick={docKind=v}){Text((if(docKind==v)"✓ " else "")+l)}}
  s.plots.filter{it.farmId==farmId}.forEach{p->
   val b=s.nativeBoundaries.find{it.id==p.id&&it.farmId==farmId}
   Text("Surface déclarée : "+p.areaM2+" m² · "+(b?.let{it.areaM2.toString()+" m² estimés, version "+it.version}?:"Aucune limite déclarée"))
   OutlinedButton(enabled=enabled&&confirmed,onClick={submit(FarmCommand(id(),"boundary.set",farmId,p.id,name=points,type=boundarySource,structure="confirmed",expectedVersion=b?.version?:0));confirmed=false}){Text("Délimiter "+p.name)}
   Text(p.name);Button(enabled=enabled&&confirmed,onClick={submit(FarmCommand(id(),"production.land",farmId,id(),plotId=p.id,type=status,structure="confirmed",date=date,reference=ref));confirmed=false}){Text("Consigner le statut foncier")}
   s.nativeLandDeclarations.filter{it.farmId==farmId&&it.plotId==p.id}.forEach{l->Text(l.date+" · "+l.status+" · "+l.reference);OutlinedButton(enabled=enabled&&confirmed,onClick={submit(FarmCommand(id(),"production.landDocument",farmId,id(),plotId=p.id,lotId=l.id,type=docKind,name=docAlias,crop=docExpiry,studioValue=(b?.version?:0).toLong(),date=date,reference=ref,structure="confirmed"));confirmed=false}){Text("Associer un justificatif "+l.reference)}}
   s.nativeLandDocuments.filter{it.farmId==farmId&&it.plotId==p.id}.forEach{Text(it.documentKind+" · "+it.documentAlias+" · "+(it.validUntil?:"Sans échéance déclarée")+" · version limite "+it.boundaryVersion+" · non vérifié")}
   s.cycles.filter{it.farmId==farmId&&it.plotId==p.id}.sortedBy{it.start}.forEach{cy->
    Text(cy.crop+" · "+cy.start+" → "+(cy.end?:"actif"))
    if(cy.end==null)OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"production.variety",farmId,id(),cycleId=cy.id,name=variety,buyerAlias=supplier,lotId=seedLot,crop=expiry,date=date,reference=ref))}){Text("Consigner une variété")}
    else OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"production.rotation",farmId,id(),plotId=p.id,cycleId=cy.id,crop=nextCrop,type=action,date=date,reference=ref))}){Text("Planifier la rotation")}
    s.nativeVarieties.filter{it.farmId==farmId&&it.cycleId==cy.id}.forEach{v->val current=NativeProduction.currentVarieties(s,farmId,cy.id).any{it.id==v.id};Text(v.variety+" · "+v.seedLot+" · échéance "+v.expiry+" · v"+v.version+" · "+(if(current)"Actuel" else "Historique"));if(cy.end==null&&current)OutlinedButton(enabled=enabled&&confirmed,onClick={submit(FarmCommand(id(),"production.varietyRevise",farmId,id(),cycleId=cy.id,lotId=v.id,name=variety,buyerAlias=supplier,crop=expiry,date=date,reference=ref,expectedVersion=v.version,structure="confirmed"));confirmed=false}){Text("Réviser le lot "+v.seedLot)}}
   }
   s.nativeRotations.filter{it.farmId==farmId&&it.plotId==p.id}.forEach{Text(it.action+" · "+it.nextCrop+" · plan déclaré")}
  }
  Text("Pêche et captures",style=MaterialTheme.typography.titleLarge)
  OutlinedTextField(zone,{zone=it.take(120)},label={Text("Zone")});OutlinedTextField(species,{species=it.take(120)},label={Text("Espèce")});OutlinedTextField(qty,{qty=it.take(16)},label={Text("Capture (g)")});OutlinedTextField(ice,{ice=it.take(16)},label={Text("Glace (g)")});OutlinedTextField(temp,{temp=it.take(5)},label={Text("Température en dixièmes °C")})
  Button(enabled=enabled&&confirmed,onClick={submit(FarmCommand(id(),"production.capture",farmId,id(),name=zone,crop=species,studioValue=qty.toLongOrNull()?:0,studioSecond=if(ice.isBlank())0 else ice.toLongOrNull()?:-1,structure="confirmed",date=date,reference=ref));confirmed=false}){Text("Consigner une capture")}
  s.nativeCaptures.filter{it.farmId==farmId}.forEach{x->
   Text(x.species+" · "+x.quantityG+" g · glace "+x.iceG+" g · "+x.zone)
   OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"production.captureCold",farmId,id(),lotId=x.id,studioValue=temp.toLongOrNull()?:Long.MIN_VALUE,date=date,reference=ref))}){Text("Consigner un relevé de température")}
   s.nativeCaptureCold.filter{it.farmId==farmId&&it.captureId==x.id}.forEach{Text(it.date+" · "+it.temperatureDeciC/10.0+" °C · conformité non évaluée")}
  }
 }
}
