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
 var grade by rememberSaveable{mutableStateOf("")};var budget by rememberSaveable{mutableStateOf("")};var until by rememberSaveable{mutableStateOf("")};var fuel by rememberSaveable{mutableStateOf("")};var depreciation by rememberSaveable{mutableStateOf("")};var scenarioCrop by rememberSaveable{mutableStateOf("")};var area by rememberSaveable{mutableStateOf("")};var revenue by rememberSaveable{mutableStateOf("")};var cost by rememberSaveable{mutableStateOf("")}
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
  Text("Raccordements de production",style=MaterialTheme.typography.titleLarge)
  OutlinedTextField(grade,{grade=it.take(120)},label={Text("Grade déclaré de récolte")});OutlinedTextField(budget,{budget=it.take(16)},label={Text("Budget eau (ml)")});OutlinedTextField(until,{until=it.take(10)},label={Text("Fin de période eau")})
  OutlinedTextField(fuel,{fuel=it.take(16)},label={Text("Carburant déclaré (ml)")});OutlinedTextField(depreciation,{depreciation=it.take(16)},label={Text("Amortissement estimé FCFA")})
  OutlinedTextField(scenarioCrop,{scenarioCrop=it.take(120)},label={Text("Culture simulée")});OutlinedTextField(area,{area=it.take(16)},label={Text("Surface simulée (m²)")});OutlinedTextField(revenue,{revenue=it.take(16)},label={Text("Recette hypothétique FCFA")});OutlinedTextField(cost,{cost=it.take(16)},label={Text("Coût hypothétique FCFA")})
  val links=s.nativeProductionLinks.filter{it.farmId==farmId}
  fun sendLink(c:FarmCommand){submit(c);confirmed=false}
  s.cycles.filter{it.farmId==farmId}.forEach{cy->
   s.nativeNurseries.filter{it.farmId==farmId}.forEach{n->n.moves.forEachIndexed{i,m->if(m.cycleId==cy.id&&links.none{it.kind=="nurseryTrace"&&it.targetId==n.id&&it.moveIndex==i})s.nativeVarieties.filter{it.farmId==farmId&&it.cycleId==cy.id&&it.seedLot.equals(n.seedLot,ignoreCase=true)&&it.date<=m.date&&it.expiry>=n.date}.forEach{v->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.nurseryTrace",farmId,id(),cycleId=cy.id,plotId=n.id,lotId=v.id,studioValue=i.toLong(),date=date,reference=ref,structure="confirmed"))}){Text("Tracer transfert "+m.reference+" / "+v.variety+" v"+v.version)}}}}
   s.events.filter{it.farmId==farmId&&it.cycleId==cy.id&&it.type=="harvest"&&links.none{x->x.kind=="harvestGrade"&&x.targetId==it.id}}.forEach{h->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.harvestGrade",farmId,id(),cycleId=cy.id,lotId=h.id,name=grade,date=date,reference=ref,structure="confirmed"))}){Text("Qualifier le lot "+h.id)}}
   s.nativeLotMoves.filter{it.farmId==farmId&&it.type=="issue"&&s.nativeInputMoves.any{x->x.id==it.id&&x.farmId==farmId&&x.cycleId==cy.id}&&links.none{x->x.kind=="fertilizerTrace"&&x.targetId==it.id}}.forEach{m->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.fertilizerTrace",farmId,id(),cycleId=cy.id,lotId=m.id,type="fertilizer_declared",date=date,reference=ref,structure="confirmed"))}){Text("Déclarer fertilisation "+m.reference)}}
   if(cy.end==null)OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.waterBudget",farmId,id(),cycleId=cy.id,crop=until,studioValue=budget.toLongOrNull()?:0,date=date,reference=ref,structure="confirmed"))}){Text("Fixer budget eau "+cy.crop)}
   s.nativeRotations.filter{it.farmId==farmId&&it.plotId==cy.plotId&&it.previousCycleId!=cy.id&&it.nextCrop.equals(cy.crop,ignoreCase=true)&&links.none{x->x.kind=="rotationLink"&&x.targetId==it.id}}.forEach{p->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.rotationLink",farmId,id(),cycleId=cy.id,lotId=p.id,date=date,reference=ref,structure="confirmed"))}){Text("Relier rotation "+p.reference+" → "+cy.crop)}}
   s.nativeBookings.filter{it.farmId==farmId&&it.status=="completed_declared"&&links.none{x->x.kind=="equipmentUse"&&x.targetId==it.id}}.forEach{b->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.equipmentUse",farmId,id(),cycleId=cy.id,lotId=b.id,priceXafPerKg=b.version.toLong(),studioValue=fuel.toLongOrNull()?:-1,studioSecond=depreciation.toLongOrNull()?:-1,date=date,reference=ref,structure="confirmed"))}){Text("Affecter matériel "+b.alias+" / "+cy.crop)}}
  }
  s.plots.filter{it.farmId==farmId}.forEach{p->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.scenario",farmId,id(),plotId=p.id,name=scenarioCrop,areaM2=area.toLongOrNull()?:0,studioValue=revenue.toLongOrNull()?:0,studioSecond=cost.toLongOrNull()?:-1,date=date,reference=ref,structure="confirmed"))}){Text("Simuler diversification "+p.name)}}
  links.forEach{x->val types=mapOf("nurseryTrace" to "Transfert tracé","harvestGrade" to "Qualité déclarée","fertilizerTrace" to "Fertilisation déclarée","waterBudget" to "Budget eau","rotationLink" to "Rotation raccordée","equipmentUse" to "Usage matériel déclaré","scenario" to "Scénario sans effet réel");Text((types[x.kind]?:x.kind)+" · "+x.reference+(x.quantity?.let{" · "+it+" "+x.unit}?:"")+(x.note?.let{" · "+it}?:""));if(x.kind=="waterBudget"){val b=NativeProduction.waterBudget(s,x);Text("Utilisé "+b.first+" ml · solde "+b.second+" ml")};if(x.kind=="scenario")Text("Différence indicative "+((x.revenueXaf?:0)-(x.amountXaf?:0))+" FCFA");if(x.kind=="equipmentUse")Text("Amortissement indicatif "+x.amountXaf+" FCFA")}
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
