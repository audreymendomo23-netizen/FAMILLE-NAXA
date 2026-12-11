package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
import kotlinx.coroutines.launch
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
@Composable fun NativeProductionPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var confirmed by rememberSaveable{mutableStateOf(false)}
 var status by rememberSaveable{mutableStateOf("search")};var variety by rememberSaveable{mutableStateOf("")};var supplier by rememberSaveable{mutableStateOf("")};var seedLot by rememberSaveable{mutableStateOf("")};var expiry by rememberSaveable{mutableStateOf("")};var nextCrop by rememberSaveable{mutableStateOf("")};var action by rememberSaveable{mutableStateOf("rotation")}
 var points by rememberSaveable{mutableStateOf("")};var boundarySource by rememberSaveable{mutableStateOf("manual")};var docKind by rememberSaveable{mutableStateOf("lease")};var docAlias by rememberSaveable{mutableStateOf("")};var docExpiry by rememberSaveable{mutableStateOf("")}
 var grade by rememberSaveable{mutableStateOf("")};var budget by rememberSaveable{mutableStateOf("")};var until by rememberSaveable{mutableStateOf("")};var fuel by rememberSaveable{mutableStateOf("")};var depreciation by rememberSaveable{mutableStateOf("")};var scenarioCrop by rememberSaveable{mutableStateOf("")};var area by rememberSaveable{mutableStateOf("")};var revenue by rememberSaveable{mutableStateOf("")};var cost by rememberSaveable{mutableStateOf("")}
 var healthNote by rememberSaveable{mutableStateOf("")};var professional by rememberSaveable{mutableStateOf("")};var productTemp by rememberSaveable{mutableStateOf("")};var fishWeight by rememberSaveable{mutableStateOf("")}
 var reviewNote by rememberSaveable{mutableStateOf("")};var metric by rememberSaveable{mutableStateOf("water")};var measureSource by rememberSaveable{mutableStateOf("measured_declared")};var measureQty by rememberSaveable{mutableStateOf("")}
 var zone by rememberSaveable{mutableStateOf("")};var species by rememberSaveable{mutableStateOf("")};var qty by rememberSaveable{mutableStateOf("")};var ice by rememberSaveable{mutableStateOf("")};var temp by rememberSaveable{mutableStateOf("")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Foncier, semences, rotations et pêche",style=MaterialTheme.typography.titleLarge)
  Text("Déclarations locales, aucune certification foncière, semencière ou sanitaire.")
  NativeProductionOperationsPanel(s,farmId,enabled,submit)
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
  Text("Élevage et aquaculture — traçabilité déclarative",style=MaterialTheme.typography.titleLarge)
  OutlinedTextField(healthNote,{healthNote=it.take(120)},label={Text("Observation sanitaire / qualité")});OutlinedTextField(professional,{professional=it.take(120)},label={Text("Alias professionnel déclaré")});OutlinedTextField(productTemp,{productTemp=it.take(5)},label={Text("Température produit (dixièmes °C)")});OutlinedTextField(fishWeight,{fishWeight=it.take(16)},label={Text("Poids récolte piscicole (g)")})
  val health=s.nativeHealthLinks.filter{it.farmId==farmId}
  s.nativeSectorEvents.filter{it.farmId==farmId&&it.sector=="herd"&&it.type=="vaccination"&&health.none{l->l.kind=="vaccinationTrace"&&l.targetId==it.id}}.forEach{e->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.vaccinationTrace",farmId,id(),lotId=e.id,name=healthNote,buyerAlias=professional,date=date,reference=ref,structure="confirmed"))}){Text("Documenter vaccination "+e.date+" · "+e.quantity+" animaux")}}
  s.animalProducts.filter{it.farmId==farmId}.forEach{x->OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.animalProductQuality",farmId,id(),lotId=x.id,name=healthNote,studioValue=productTemp.toLongOrNull()?:Long.MIN_VALUE,date=date,reference=ref,structure="confirmed"))}){Text("Relever qualité "+x.type+" "+x.reference)}}
  s.nativeSectorEvents.filter{it.farmId==farmId&&it.sector=="fish"&&it.type=="harvest"&&health.none{l->l.kind=="fishLot"&&l.targetId==it.id}}.forEach{e->val w=s.nativePondChecks.filter{it.farmId==farmId&&it.cycleId==e.targetId&&it.date<=e.date}.maxByOrNull{it.date};OutlinedButton(enabled=enabled&&confirmed,onClick={sendLink(FarmCommand(id(),"production.fishLot",farmId,id(),lotId=e.id,offerId=w?.id?:"",name=healthNote,studioValue=fishWeight.toLongOrNull()?:0,date=date,reference=ref,structure="confirmed"))}){Text("Tracer lot piscicole "+e.date+" · "+e.quantity+" poissons")}}
  health.filter{it.caseId==null}.forEach{x->Text(x.kind+" · "+x.reference+" · "+x.note+" · "+x.quantity+" "+x.unit+(if(x.kind=="animalProductQuality")" · "+(x.temperatureDeciC?:0)/10.0+" °C · "+(if(x.held==true)"Sous blocage" else "Non certifié") else "")+(if(x.kind=="fishLot")" · "+x.fishCount+" poissons · "+(if(x.waterId!=null)"Relevé eau lié" else "Sans relevé eau") else "")+" · aucune autorisation de vente")}
  Text("Rapprochements logistiques, financiers, pédagogiques et expérimentaux",style=MaterialTheme.typography.titleLarge)
  Text("Instantanés locaux : aucune certification, écriture comptable ou mutation de production.")
  OutlinedTextField(reviewNote,{reviewNote=it.take(120)},label={Text("Observation de rapprochement")});OutlinedTextField(measureQty,{measureQty=it.take(16)},label={Text("Quantité environnementale")})
  listOf("water" to "Eau (ml)","energy" to "Énergie (Wh)","waste" to "Déchets (g)","fuel" to "Carburant (ml)").forEach{(v,l)->OutlinedButton(onClick={metric=v}){Text((if(metric==v)"✓ " else "")+l)}}
  listOf("measured_declared" to "Mesure déclarée","estimated" to "Estimation").forEach{(v,l)->OutlinedButton(onClick={measureSource=v}){Text((if(measureSource==v)"✓ " else "")+l)}}
  val evidence=s.nativeCrossWaveLinks.filter{it.farmId==farmId}
  fun review(kind:String,cycle:String="",target:String="",n:Long=0,type:String="",source:String="",coldId:String=""){sendLink(FarmCommand(id(),"production."+kind,farmId,id(),cycleId=cycle,lotId=target,offerId=coldId,studioValue=n,type=type,crop=source,name=reviewNote,date=date,reference=ref,structure="confirmed"))}
  s.nativeTransports.filter{it.farmId==farmId&&it.status=="received"&&evidence.none{y->y.kind=="transportProof"&&y.targetId==it.id}}.forEach{t->OutlinedButton(enabled=enabled&&confirmed,onClick={review("transportProof",target=t.id,n=t.version.toLong())}){Text("Rapprocher transport reçu "+t.reference)}}
  s.nativeBatches.filter{it.farmId==farmId}.forEach{b->
   val prior=evidence.filter{it.kind=="batchEvidence"&&it.targetId==b.id&&it.sourceVersion==b.version}
   if(prior.isEmpty())OutlinedButton(enabled=enabled&&confirmed,onClick={review("batchEvidence",target=b.id,n=b.version.toLong())}){Text("Tracer qualité et filiation "+b.product)}
   s.nativeCold.filter{it.farmId==farmId&&it.batchId==b.id&&prior.none{y->y.coldId==it.id}}.forEach{cold->OutlinedButton(enabled=enabled&&confirmed,onClick={review("batchEvidence",target=b.id,n=b.version.toLong(),coldId=cold.id)}){Text("Relier relevé froid "+b.product+" · "+cold.date+" · "+cold.temperatureDeciC/10.0+" °C · "+cold.reference)}}
  }
  s.cycles.filter{it.farmId==farmId}.forEach{cy->
   OutlinedButton(enabled=enabled&&confirmed,onClick={review("environmentMeasure",cy.id,n=measureQty.toLongOrNull()?:-1,type=metric,source=measureSource)}){Text("Consigner indicateur "+cy.crop)}
   OutlinedButton(enabled=enabled&&confirmed,onClick={review("financeReview",cy.id)}){Text("Figer rapprochement financier "+cy.crop)}
   s.nativeStudyPlans.filter{it.farmId==farmId&&it.completedDate!=null&&evidence.none{y->y.kind=="studyEvidence"&&y.targetId==it.id}}.forEach{p->OutlinedButton(enabled=enabled&&confirmed,onClick={review("studyEvidence",cy.id,p.id)}){Text("Relier formation "+p.topic+" → "+cy.crop)}}
   s.nativeCoachLinks.filter{it.farmId==farmId&&it.cycleId==cy.id}.forEach{l->OutlinedButton(enabled=enabled&&confirmed,onClick={review("coachReview",cy.id,l.id)}){Text("Figer bilan Coach "+cy.crop)}}
   s.nativeProtocols.filter{it.farmId==farmId&&it.cycleId==cy.id&&it.status=="closed"&&evidence.none{y->y.kind=="labReview"&&y.targetId==it.id}}.forEach{p->OutlinedButton(enabled=enabled&&confirmed,onClick={review("labReview",cy.id,p.id)}){Text("Relier expérience "+p.title)}}
  }
  evidence.forEach{x->Text(x.kind+" · "+x.reference+" · "+x.note+(x.quantity?.let{" · "+it+" "+x.unit}?:"")+(x.indicativeDifferenceXaf?.let{" · écart indicatif "+it+" FCFA"}?:"")+(x.quality?.let{" · état historique "+it}?:"")+(x.coldId?.let{" · relevé froid "+it}?:"")+" · preuve locale")}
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

@Composable private fun NativeProductionOperationsPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 val uri=androidx.compose.ui.platform.LocalUriHandler.current
 val scope=rememberCoroutineScope();var remoteCity by rememberSaveable{mutableStateOf("")};var remoteBudget by rememberSaveable{mutableStateOf("")};var remoteConsent by rememberSaveable{mutableStateOf(false)};var searchStatus by remember{mutableStateOf("")};var remotePage by remember{mutableStateOf<NativeLandPage?>(null)};var searching by remember{mutableStateOf(false)}
 var outputLocation by rememberSaveable{mutableStateOf("")};var outputQty by rememberSaveable{mutableStateOf("")};var countRef by rememberSaveable{mutableStateOf("")};var outputAction by rememberSaveable{mutableStateOf("count")};var leadAction by rememberSaveable{mutableStateOf("visit_planned")};var evidence by rememberSaveable{mutableStateOf("")}
 var commercialActor by rememberSaveable{mutableStateOf("")};var commercialProof by rememberSaveable{mutableStateOf("")};var amount by rememberSaveable{mutableStateOf("")};var distinct by rememberSaveable{mutableStateOf(false)}
 var listing by rememberSaveable{mutableStateOf("")};var city by rememberSaveable{mutableStateOf("")};var intent by rememberSaveable{mutableStateOf("rent")};var note by rememberSaveable{mutableStateOf("")};var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var confirm by rememberSaveable{mutableStateOf(false)};var decision by rememberSaveable{mutableStateOf("review")}
 fun id()=UUID.randomUUID().toString()
 Text("Parcours de production · rapprochement des preuves locales")
 OutlinedButton(onClick={runCatching{uri.openUri(NativeProductionOperations.LOYABLE_TERRAIN)}}){Text("Rechercher un terrain sur LOYABLE")}
 Text("Choisir Terrain dans le marketplace. Annonce et droits non vérifiés.")
 OutlinedTextField(remoteCity,{remoteCity=it.take(120)},label={Text("Ville de recherche LOYABLE")});OutlinedTextField(remoteBudget,{remoteBudget=it.take(10)},label={Text("Loyer maximal FCFA facultatif")});Row{Checkbox(remoteConsent,{remoteConsent=it});Text("Autoriser recherche publique ville et budget")}
 fun search(offset:Int){val c=NativeLandSearch.criteria(remoteCity,remoteBudget,offset,remoteConsent);if(c==null){searchStatus="Critères ou consentement invalides";return};if(BuildConfig.LAND_SEARCH_URL.isEmpty()){searchStatus="Relais de recherche non configuré";return};searching=true;scope.launch{val result=withContext(Dispatchers.IO){NativeLandSearch.search(c)};remotePage=result;searchStatus=if(result==null)"Recherche indisponible" else if(result.rows.isEmpty())"Aucun terrain visible" else "Résultats publics, usage agricole non vérifié";searching=false}}
 OutlinedButton(enabled=!searching,onClick={search(0)}){Text("Rechercher terrains LOYABLE")}
 Text(searchStatus)
 remotePage?.rows?.forEach{r->Text(r.title+" · "+r.city+" · loyer déclaré "+r.rent+" FCFA");OutlinedButton(enabled=enabled,onClick={listing=r.id;city=r.city;searchStatus="Annonce sélectionnée, confirmer la présélection"}){Text("Retenir ce terrain")}}
 remotePage?.next_offset?.let{n->OutlinedButton(enabled=!searching,onClick={search(n)}){Text("Résultats suivants")}}
 OutlinedTextField(listing,{listing=it.take(100)},label={Text("Identifiant annonce LOYABLE")});OutlinedTextField(city,{city=it.take(120)},label={Text("Ville déclarée")})
 listOf("rent" to "Location","purchase" to "Achat à vérifier","partner" to "Partenariat à vérifier").forEach{(v,l)->OutlinedButton(onClick={intent=v}){Text((if(intent==v)"✓ " else "")+l)}}
 OutlinedTextField(date,{date=it.take(10)},label={Text("Date de revue")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence unique")});OutlinedTextField(note,{note=it.take(120)},label={Text("Observation de revue")});Row{Checkbox(confirm,{confirm=it});Text("Confirmer la déclaration")}
 OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.landLead",farmId,id(),lotId=listing,name=city,type=intent,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Retenir une annonce LOYABLE")}

 OutlinedTextField(evidence,{evidence=it.take(120)},label={Text("Référence preuve foncière")})
 listOf("visit_planned","visit_declared","reviewed_declared","retained_for_verification","rejected").forEach{v->OutlinedButton(onClick={leadAction=v}){Text((if(leadAction==v)"✓ " else "")+v)}}
 s.nativeLandLeads.filter{it.farmId==farmId}.forEach{lead->OutlinedButton(onClick={runCatching{uri.openUri(lead.url)}}){Text(lead.city+" · "+lead.listingId+" · non vérifiée")};Text("Étape : "+NativeProductionOperations.landStatus(s,lead));OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.landLeadStep",farmId,id(),lotId=lead.id,type=leadAction,name=note,offerId=evidence,date=date,reference=ref,structure="confirmed",studioSecond=s.nativeLandLeadSteps.count{it.farmId==farmId&&it.leadId==lead.id}.toLong()));confirm=false}){Text("Consigner étape foncière")}}
 Text("Sorties physiques · aucune autorisation de vente")
 OutlinedTextField(outputLocation,{outputLocation=it.take(120)},label={Text("Emplacement")});OutlinedTextField(outputQty,{outputQty=it.take(16)},label={Text("Quantité comptée / perte exacte")});OutlinedTextField(countRef,{countRef=it.take(120)},label={Text("Référence dernier comptage")})
 listOf("count" to "Comptage","loss" to "Perte","transfer" to "Transfert").forEach{(v,l)->OutlinedButton(onClick={outputAction=v}){Text((if(outputAction==v)"✓ " else "")+l)}}
 NativeProductionOperations.productiveSources(s,farmId).filter{x->s.nativeProductiveOutputs.none{it.farmId==farmId&&it.sourceKind==x.kind&&it.sourceId==x.id}}.forEach{x->OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.outputRegister",farmId,id(),lotId=x.id,type=x.kind,name=outputLocation,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Enregistrer sortie "+x.kind+" · "+x.quantity+" "+x.unit)}}
 s.nativeProductiveOutputs.filter{it.farmId==farmId}.forEach{x->val b=NativeProductionOperations.balance(s,x);Text(x.sourceKind+" · "+b.quantity+" "+b.unit+" · "+b.location+" · vente distante non confirmée");OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.outputEvent",farmId,id(),lotId=x.id,type=outputAction,name=note,buyerAlias=outputLocation,offerId=countRef,date=date,reference=ref,structure="confirmed",studioValue=outputQty.toLongOrNull()?:-1L,studioSecond=b.version.toLong()));confirm=false}){Text("Consigner mouvement "+x.sourceId)}}
 listOf("review" to "Revue déclarée","action_required" to "Action nécessaire").forEach{(v,l)->OutlinedButton(onClick={decision=v}){Text((if(decision==v)"✓ " else "")+l)}}

 OutlinedTextField(commercialActor,{commercialActor=it.take(120)},label={Text("Alias intervenant commerce")});OutlinedTextField(commercialProof,{commercialProof=it.take(120)},label={Text("Référence externe / alias acheteur")});OutlinedTextField(amount,{amount=it.take(16)},label={Text("Montant total déclaré FCFA")});Row{Checkbox(distinct,{distinct=it});Text("Coût distinct non déjà affecté")}
 s.nativeProductiveOutputs.filter{it.farmId==farmId}.forEach{x->val v=NativeProductionOperations.commerceView(s,x);val bal=NativeProductionOperations.balance(s,x);val cost=NativeProductionOperations.productiveCost(s,x);Text(x.sourceId+" · "+bal.quantity+" "+bal.unit+" · réservés "+v.reserved+" · coûts "+cost.first+" FCFA · livraisons déclarées "+v.declaredRevenueXaf+" FCFA · paiement non vérifié")
  NativeCycleCosts.sources(s,farmId).filter{it.remainingXaf>0}.forEach{src->OutlinedButton(enabled=enabled&&confirm&&distinct,onClick={submit(FarmCommand(id(),"production.outputCost",farmId,id(),lotId=x.id,plotId=src.id,type="distinct_declared",studioValue=amount.toLongOrNull()?:-1,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Affecter coût "+src.reference+" à "+x.sourceId)}}
  fun action(kind:String,link:String=""){submit(FarmCommand(id(),"production.outputCommerce",farmId,id(),lotId=x.id,type=kind,name=note,buyerAlias=commercialActor,crop=commercialProof,offerId=link,studioSecond=v.version.toLong(),studioValue=outputQty.toLongOrNull()?:-1,priceXafPerKg=amount.toLongOrNull()?:-1,date=date,reference=ref,structure="confirmed"));confirm=false}
  OutlinedButton(enabled=enabled&&confirm,onClick={action("review",NativeProductionOperations.outputEvidence(s,x,date)?:"")}){Text("Consigner revue sanitaire déclarée "+x.sourceId)}
  OutlinedButton(enabled=enabled&&confirm,onClick={action("hold")}){Text("Bloquer sortie "+x.sourceId)}
  OutlinedButton(enabled=enabled&&confirm,onClick={action("reserve")}){Text("Réserver sortie locale "+x.sourceId)}
  v.active.forEach{r->OutlinedButton(enabled=enabled&&confirm,onClick={action("cancel",r.id)}){Text("Annuler réservation "+r.reference)};OutlinedButton(enabled=enabled&&confirm,onClick={action("dispatch",r.id)}){Text("Déclarer livraison "+r.reference)}}
 }
 NativeProductionOperations.dossiers(s,farmId).forEach{x->Text(NativeProductionOperations.tracks[x.track]+" · "+x.name);x.checks.forEach{Text(it.key+" : "+(if(it.ids.isEmpty())"aucune preuve enregistrée" else it.ids.size.toString()+" référence(s) locale(s)"))};OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.trackReview",farmId,id(),type=x.track,lotId=x.targetId,name=note,buyerAlias=decision,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Consigner la revue · "+x.name)}}
 s.nativeProductionReviews.filter{it.farmId==farmId}.forEach{Text(it.date+" · "+it.track+" · "+it.decision+" · "+it.reference+" · qualification non acquise")}
}
