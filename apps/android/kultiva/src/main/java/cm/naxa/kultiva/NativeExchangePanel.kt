package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeExchangePanel(s:FarmState,enabled:Boolean,submit:(FarmCommand)->Unit){
 var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var note by rememberSaveable{mutableStateOf("")};var buyer by rememberSaveable{mutableStateOf("")};var qty by rememberSaveable{mutableStateOf("")};var price by rememberSaveable{mutableStateOf("")};var expiry by rememberSaveable{mutableStateOf("")};var confirm by rememberSaveable{mutableStateOf(false)}
 var condition by rememberSaveable{mutableStateOf("unassessed")};var operator by rememberSaveable{mutableStateOf("")}
 var grade by rememberSaveable{mutableStateOf("")};var priceMarket by rememberSaveable{mutableStateOf("")};var priceUnit by rememberSaveable{mutableStateOf("kg")}
 var demandLocation by rememberSaveable{mutableStateOf("")};var audience by rememberSaveable{mutableStateOf("B2C")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Négociations, litiges, interventions et communauté",style=MaterialTheme.typography.titleLarge)
  Text("Registres locaux, sans contrat, paiement ou publication externe.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")});OutlinedTextField(note,{note=it.take(120)},label={Text("Objet / motif / observation")});OutlinedTextField(buyer,{buyer=it.take(120)},label={Text("Alias acheteur")});OutlinedTextField(qty,{qty=it.take(16)},label={Text("Quantité (g)")});OutlinedTextField(price,{price=it.take(16)},label={Text("Prix FCFA/kg")});OutlinedTextField(expiry,{expiry=it.take(10)},label={Text("Validité du devis")});Row{Checkbox(confirm,{confirm=it});Text("Confirmation explicite")}
  OutlinedTextField(demandLocation,{demandLocation=it.take(120)},label={Text("Localité approximative du besoin")})
  OutlinedTextField(grade,{grade=it.take(120)},label={Text("Grade / qualité déclarée")});OutlinedTextField(priceMarket,{priceMarket=it.take(120)},label={Text("Marché du relevé")});Row{listOf("kg","piece","litre").forEach{v->OutlinedButton(onClick={priceUnit=v}){Text((if(v==priceUnit)"✓ " else "")+v)}}}
  Row{listOf("B2C","B2B").forEach{v->OutlinedButton(onClick={audience=v}){Text((if(v==audience)"✓ " else "")+v)}}}
  for(f in s.farms){
   Text(f.name,style=MaterialTheme.typography.titleMedium)
   Text("Catalogue local : date de disponibilité dans le champ validité ; prévisions non réservables.")
   fun describe(target:String,mode:String){submit(FarmCommand(id(),"exchange.catalog",f.id,id(),plotId=target,type=mode,name=grade,buyerAlias=demandLocation,crop=expiry,date=date,reference=ref,quantity=qty.toLongOrNull(),priceXafPerKg=price.toLongOrNull()?:0,structure="confirmed"));confirm=false}
   s.offers.filter{it.farmId==f.id&&it.state=="open"&&s.nativeCatalog.none{x->x.farmId==f.id&&x.targetId==it.id&&x.mode=="present"}}.forEach{o->OutlinedButton(enabled=enabled&&confirm,onClick={describe(o.id,"present")}){Text("Décrire offre "+o.title)}}
   s.cycles.filter{it.farmId==f.id&&it.end==null&&s.nativeCatalog.none{x->x.farmId==f.id&&x.targetId==it.id&&x.mode=="future"}}.forEach{c->OutlinedButton(enabled=enabled&&confirm,onClick={describe(c.id,"future")}){Text("Prévoir récolte "+c.crop)}}
   s.nativeCatalog.filter{it.farmId==f.id}.forEach{x->val quantity=if(x.forecast)x.quantityG else s.offers.find{it.id==x.targetId&&it.farmId==f.id}?.let{Commerce.availableOffer(s,it)}?:0L;Text(x.product+" · "+x.grade+" · "+x.location+" · "+quantity+" g · "+x.priceXafPerKg+" FCFA/kg · "+x.available+" · "+(if(x.forecast)"Prévision non réservable" else "Quantité libre actuelle"))}
   Text("Besoins et appels d’offres : objet=produit, quantité, alias acheteur, localité et validité=date souhaitée. Déclaration locale non publiée.")
   Button(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"exchange.demand",f.id,id(),name=note,buyerAlias=buyer,offerId=demandLocation,type=audience,quantity=qty.toLongOrNull(),crop=expiry,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Préparer un besoin "+audience)}
   s.nativeDemands.filter{it.farmId==f.id}.forEach{d->
    Text(d.product+" · "+d.audience+" · "+d.location+" · reste "+NativeExchange.remainingDemand(s,d)+" g · "+d.status+" · "+d.due)
    if(d.status=="draft_local")OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"exchange.demandReview",f.id,d.id,date=date,reference=ref,structure="confirmed",expectedVersion=d.version));confirm=false}){Text("Examiner le besoin")}
    if(d.status!="cancelled")OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"exchange.demandCancel",f.id,d.id,date=date,reference=ref,structure="confirmed",expectedVersion=d.version));confirm=false}){Text("Annuler le besoin")}
    if(d.status=="reviewed_local"&&NativeExchange.remainingDemand(s,d)>0)s.events.filter{h->h.farmId==f.id&&h.type=="harvest"&&h.unit=="g"&&s.cycles.any{it.id==h.cycleId&&it.farmId==f.id&&it.crop.equals(d.product,ignoreCase=true)}}.forEach{h->
     OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"exchange.quote",f.id,id(),plotId=d.id,lotId=h.id,name=d.product,buyerAlias=d.buyer,quantity=qty.toLongOrNull(),priceXafPerKg=price.toLongOrNull()?:0,crop=expiry,date=date,reference=ref))}){Text("Devis pour le besoin · "+h.id)}
    }
   }
   Text("Observatoire : objet=produit, alias acheteur=marché pour ce relevé, référence=source. Prix déclaré, pas une prévision.")
   OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"exchange.price",f.id,id(),name=note,crop=buyer,priceXafPerKg=price.toLongOrNull()?:0,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Consigner un prix")}
   OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"exchange.priceDetailed",f.id,id(),name=note,crop=priceMarket,buyerAlias=grade,type=priceUnit,priceXafPerKg=price.toLongOrNull()?:0,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Consigner un prix détaillé")}
   NativeExchange.priceSummary(s,f.id,date).forEach{x->Text(x.product+" · "+x.market+" · "+x.count+" relevés · "+x.grade+" · "+x.min+"–"+x.max+" FCFA/"+x.unit+" · médiane "+x.median+" · "+x.firstDate+" à "+x.lastDate+" · sources "+x.sources.joinToString(", "))}
   fun send(kind:String,entity:String=id(),version:Int=0,plot:String="",lot:String="",offer:String="",type:String=""){submit(FarmCommand(id(),kind,f.id,entity,plotId=plot,lotId=lot,offerId=offer,expectedVersion=version,type=type,name=note,buyerAlias=buyer,date=date,reference=ref,crop=expiry,quantity=qty.toLongOrNull(),priceXafPerKg=price.toLongOrNull()?:0,structure=if(confirm)"confirmed" else ""));confirm=false}
   s.events.filter{it.farmId==f.id&&it.type=="harvest"&&it.unit=="g"}.forEach{h->
    val crop=s.cycles.find{it.id==h.cycleId&&it.farmId==f.id}?.crop?:""
    Text("Passeport local "+h.id+" · "+crop+" · "+h.date+" · "+h.quantity+" g · "+(if(NativeRecall.held(s,f.id,h.id))"RAPPEL" else "non certifié"))
    s.nativeBatches.filter{it.farmId==f.id&&it.lotId==h.id}.forEach{b->Text(b.product+" · "+b.outputG+" g · "+(if(NativeRecall.held(s,f.id,h.id))"held_by_recall" else b.quality))}
    OutlinedButton(enabled=enabled,onClick={send("exchange.quote",lot=h.id)}){Text("Préparer un devis")}
   }
   s.nativeQuotes.filter{it.farmId==f.id}.forEach{q->Text(q.title+" · "+q.quantityG+" g · "+q.price+" FCFA/kg · "+q.status+" · "+q.history.size+" révisions")
    if(q.status=="proposed"){OutlinedButton(enabled=enabled,onClick={send("exchange.counter",q.id,q.version)}){Text("Contre-offre")};Button(enabled=enabled&&confirm,onClick={send("exchange.accept",q.id,q.version,lot=id(),offer=id())}){Text("Accepter et réserver")};OutlinedButton(enabled=enabled,onClick={send("exchange.reject",q.id,q.version)}){Text("Refuser")}}}
   s.nativeQuotes.filter{it.farmId==f.id&&it.status=="accepted_local"}.forEach{q->val o=s.orders.find{it.id==q.orderId&&it.farmId==f.id&&it.state=="reserved"};if(o!=null&&s.nativeContracts.none{it.orderId==o.id&&it.farmId==f.id&&it.orderVersion==o.version})OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"exchange.contractDraft",f.id,id(),plotId=q.id,studioValue=o.version.toLong(),name=note,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Préparer un contrat brouillon "+q.title)}}
   s.nativeContracts.filter{it.farmId==f.id}.forEach{x->Text("Contrat non signé · "+x.quantityG+" g · "+x.totalXaf+" FCFA · lot "+x.lotId+" · "+x.reference+" · "+(if(NativeExchange.contractCurrent(s,x))"Brouillon actuel" else "Brouillon historique, à réexaminer"))}
   s.orders.filter{it.farmId==f.id&&it.state!="cancelled"}.forEach{o->OutlinedButton(enabled=enabled,onClick={send("exchange.dispute",plot=o.id)}){Text("Ouvrir un litige "+o.id)}}
   s.nativeDisputes.filter{it.farmId==f.id}.forEach{x->Text(x.reason+" · "+x.status);if(x.status=="open")listOf("agreement_declared" to "Accord déclaré","unresolved_closed" to "Clore sans accord").forEach{(v,l)->OutlinedButton(enabled=enabled&&confirm,onClick={send("exchange.resolve",x.id,x.version,type=v)}){Text(l)}}}
   Text("État matériel déclaré, non certifié.");OutlinedTextField(operator,{operator=it.take(120)},label={Text("Alias opérateur")});listOf("unassessed" to "Non évalué","good" to "Bon état déclaré","damaged" to "Dégradation déclarée").forEach{(valeur,libelle)->OutlinedButton(onClick={condition=valeur}){Text((if(condition==valeur)"✓ " else "")+libelle)}}
   s.nativeBookings.filter{it.farmId==f.id&&it.status in setOf("reserved","completed_declared")}.forEach{b->OutlinedButton(enabled=enabled&&operator.isNotBlank(),onClick={submit(FarmCommand(id(),"exchange.intervention",f.id,id(),plotId=b.id,name=note,buyerAlias=operator,type=condition,date=date,reference=ref));confirm=false}){Text("Consigner intervention "+b.id)}}
   s.nativeInterventions.filter{it.farmId==f.id}.forEach{x->Text(x.date+" · "+x.note+" · "+x.reference+" · "+(x.operator?:"Opérateur non renseigné")+" · "+(x.condition?:"Non évalué")+" · "+(x.disputeStatus?:"Sans litige"));if(x.disputeStatus==null)OutlinedButton(enabled=enabled&&confirm,onClick={send("exchange.interventionDispute",x.id,x.version)}){Text("Ouvrir un litige matériel")};if(x.disputeStatus=="open")listOf("agreement_declared" to "Accord déclaré","unresolved_closed" to "Clore sans accord").forEach{(v,l)->OutlinedButton(enabled=enabled&&confirm,onClick={send("exchange.interventionResolve",x.id,x.version,type=v)}){Text(l)}}}
   Button(enabled=enabled&&confirm,onClick={send("exchange.post")}){Text("Ajouter une publication locale")}
   s.nativePosts.filter{it.farmId==f.id}.forEach{x->Text(if(x.hidden)"Publication masquée" else x.note);if(!x.hidden)OutlinedButton(enabled=enabled,onClick={send("exchange.report",plot=x.id)}){Text("Signaler")}}
   s.nativeReports.filter{it.farmId==f.id}.forEach{x->Text(x.reason+" · "+x.status);if(x.status=="pending")listOf("hide" to "Masquer localement","dismiss" to "Classer").forEach{(v,l)->OutlinedButton(enabled=enabled&&confirm,onClick={send("exchange.moderate",x.id,x.version,type=v)}){Text(l)}};if(x.status=="hide")OutlinedButton(enabled=enabled&&confirm,onClick={send("exchange.appeal",x.id,x.version)}){Text("Contester le masquage")};if(x.status=="appealed")listOf("restore" to "Restaurer après réexamen","uphold" to "Maintenir le masquage").forEach{(v,l)->OutlinedButton(enabled=enabled&&confirm,onClick={send("exchange.appealReview",x.id,x.version,type=v)}){Text(l)}}}
  }
 }
}
