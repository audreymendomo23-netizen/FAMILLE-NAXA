package cm.naxa.kultiva

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.util.UUID
import kotlinx.coroutines.launch

private fun commerceId()=UUID.randomUUID().toString()
@Composable fun MarketScreen(s:FarmState,enabled:Boolean,commit:suspend (FarmCommand)->String?,page:String="lots"){
    var action by rememberSaveable{mutableStateOf("")}
    var selection by rememberSaveable{mutableStateOf("")}
    var label by rememberSaveable{mutableStateOf("")}
    var quantity by rememberSaveable{mutableStateOf("")}
    var price by rememberSaveable{mutableStateOf("")}
    var replacement by rememberSaveable{mutableStateOf("")};var consent by rememberSaveable{mutableStateOf(false)}
    var error by rememberSaveable{mutableStateOf<String?>(null)}
    val scope=rememberCoroutineScope()
    var saving by remember { mutableStateOf(false) }
    fun start(kind:String,id:String){action=kind;selection=id;label="";quantity="";price="";replacement="";consent=false;error=null}
    if(action.isNotEmpty()) AlertDialog(onDismissRequest={action=""},title={Text(when(action){"offer.create"->"Préparer une offre";"order.reserve"->"Réserver une commande locale";"order.deliver"->"Déclarer une livraison";"order.partial"->"Livraison partielle";"order.substitute"->"Substitution du lot";"order.cancelRemainder"->"Annuler le reliquat";"offer.close"->"Clôturer l’offre";"offer.cancel"->"Annuler l'offre";else->"Annuler la réservation"})},text={
        Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
            if(action in setOf("offer.create","order.reserve","order.deliver","order.partial","order.cancelRemainder","offer.close","order.substitute"))OutlinedTextField(label,{label=it.take(120)},label={Text(when(action){"offer.create"->"Produit";"order.reserve"->"Alias fictif de l'acheteur";else->"Référence fictive"})})
            if(action in setOf("offer.create","order.reserve","order.partial"))OutlinedTextField(quantity,{quantity=it.take(16)},label={Text("Quantité (g)")})
            if(action=="order.substitute"){Text("Même produit, même prix, avant toute livraison. Consentement déclaré requis.");s.orders.find{it.id==selection}?.let{o->Commerce.substitutionOffers(s,o).forEach{x->OutlinedButton(onClick={replacement=x.id}){Text((if(replacement==x.id)"✓ " else "")+x.title+" · lot "+x.lotId)}}};Row{Checkbox(consent,{consent=it});Text("Consentement déclaré")}}
            if(action=="offer.create")OutlinedTextField(price,{price=it.take(16)},label={Text("Prix FCFA/kg")})
            error?.let{Text(it,color=MaterialTheme.colorScheme.error)}
        }
    },confirmButton={TextButton(enabled=enabled&&!saving&&(action!="order.substitute"||consent&&replacement.isNotBlank()),onClick={
        val c=when(action){
            "offer.create"->s.events.find{it.id==selection&&it.type=="harvest"}?.let{FarmCommand(commerceId(),action,it.farmId,commerceId(),name=label,quantity=quantity.toLongOrNull(),lotId=it.id,priceXafPerKg=price.toLongOrNull()?:0)}
            "order.reserve"->s.offers.find{it.id==selection}?.let{FarmCommand(commerceId(),action,it.farmId,commerceId(),quantity=quantity.toLongOrNull(),expectedVersion=it.version,offerId=it.id,buyerAlias=label)}
            "order.substitute"->s.orders.find{it.id==selection}?.let{o->Commerce.substitutionOffers(s,o).find{it.id==replacement}?.let{x->FarmCommand(commerceId(),action,o.farmId,o.id,offerId=x.id,expectedVersion=o.version,studioValue=x.version.toLong(),reference=label,structure=if(consent)"confirmed" else "")}}
            "offer.cancel","offer.close"->s.offers.find{it.id==selection}?.let{FarmCommand(commerceId(),action,it.farmId,it.id,expectedVersion=it.version,reference=label)}
            else->s.orders.find{it.id==selection}?.let{FarmCommand(commerceId(),action,it.farmId,it.id,expectedVersion=it.version,reference=label,quantity=quantity.toLongOrNull())}
        }
        if(!saving){saving=true;scope.launch{try{error=if(c==null)"Élément indisponible" else commit(c);if(error==null)action=""}finally{saving=false}}}
    }){Text("Enregistrer")}},dismissButton={TextButton(onClick={action=""}){Text("Retour")}})
    LazyColumn(state=rememberLazyListState(),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        item{Text(AgrNavigation.title("market:"+page),style=MaterialTheme.typography.headlineMedium);Text("Paiements non vérifiés");error?.let{Text(it,color=MaterialTheme.colorScheme.error)}}
        if(page=="recall"){
        item{NativeRecallPanel(s,enabled&&!saving,commit)}
        }
        if(page=="exchange"){
        item{NativeExchangePanel(s,enabled&&!saving){command->if(!saving){saving=true;scope.launch{try{error=commit(command)}finally{saving=false}}}};if(action.isEmpty())error?.let{Text(it,color=MaterialTheme.colorScheme.error)}}
        }
        if(page=="lots"){
        item{Text("Lots disponibles",style=MaterialTheme.typography.titleLarge)}
        items(s.events.filter{it.type=="harvest"&&(Commerce.availableLot(s,it.farmId,it.id)?:0)>0},key={"lot-"+it.id}){h->
            Card{Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
                Text((s.cycles.find{it.id==h.cycleId&&it.farmId==h.farmId}?.crop?:"Culture")+" · "+h.date)
                Text("Origine déclarée · "+Commerce.availableLot(s,h.farmId,h.id)+" g disponibles")
                Button(enabled=enabled,onClick={start("offer.create",h.id)}){Text("Préparer une offre")}
            }}
        }
        }
        if(page=="offers"){
        item{Text("Mes offres",style=MaterialTheme.typography.titleLarge)}
        items(s.offers,key={"offer-"+it.id}){o->Card{Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
            Text(o.title,style=MaterialTheme.typography.titleMedium);Text(o.state+" · "+Commerce.availableOffer(s,o)+" g libres · "+o.priceXafPerKg+" FCFA/kg")
            if(o.state=="open"&&(Commerce.availableOffer(s,o)?:0)>0)Button(enabled=enabled,onClick={start("order.reserve",o.id)}){Text("Réserver")}
            if(o.state=="open"&&s.orders.none{it.offerId==o.id&&it.state in setOf("reserved","partial")})OutlinedButton(enabled=enabled,onClick={start("offer.close",o.id)}){Text("Clôturer l’offre")}
            if(o.state=="open"&&s.orders.none{it.offerId==o.id&&it.state!="cancelled"})OutlinedButton(enabled=enabled,onClick={start("offer.cancel",o.id)}){Text("Annuler l'offre")}
        }}}
        }
        if(page=="orders"){
        item{Text("Commandes locales",style=MaterialTheme.typography.titleLarge)}
        items(s.orders,key={"order-"+it.id}){o->Card{Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
            Text(o.state+" · "+o.quantityG+" g · "+o.totalXaf+" FCFA");Text("Paiement non vérifié");o.deliveryReference?.let{Text("Référence déclarée : "+it)}
            if(Commerce.deliveredG(o)>0)Text("Livré : "+Commerce.deliveredG(o)+" g · "+Commerce.deliveredXaf(o)+" FCFA non encaissés vérifiés")
            o.substitutions.forEach{x->Text("Substitution consentie : "+x.fromLotId+" → "+x.toLotId+" · "+x.reference)}
            if(Commerce.substitutionOffers(s,o).isNotEmpty())OutlinedButton(enabled=enabled&&!saving,onClick={start("order.substitute",o.id)}){Text("Substituer le lot")}
            val held=NativeRecall.held(s,o.farmId,o.lotId)
            if(held)Text("Lot rappelé : livraison bloquée",color=MaterialTheme.colorScheme.error)
            if(!held&&o.state in setOf("reserved","partial"))OutlinedButton(enabled=enabled,onClick={start("order.partial",o.id)}){Text("Livraison partielle")}
            if(o.state=="partial")OutlinedButton(enabled=enabled,onClick={start("order.cancelRemainder",o.id)}){Text("Annuler le reliquat")}
            if(o.state=="reserved"){Button(enabled=enabled&&!held,onClick={start("order.deliver",o.id)}){Text("Déclarer une livraison")};OutlinedButton(enabled=enabled,onClick={start("order.cancel",o.id)}){Text("Annuler la réservation")}}
        }}}
        }
    }
}
@Composable fun FarmTwinScreen(s:FarmState){
    LazyColumn(state=rememberLazyListState(),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        item{Text("Farm Twin",style=MaterialTheme.typography.headlineMedium);Text("Synthèse locale calculée, pas un diagnostic ni une IA générative.")}
        items(s.farms,key={it.id}){farm->val t=Commerce.twin(s,farm.id);if(t!=null)Card{Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
            Text(farm.name,style=MaterialTheme.typography.titleLarge);Text("Parcelles : "+t.plots+" · Cycles actifs : "+t.activeCycles)
            Text("Récoltes non affectées : "+t.unallocatedHarvestG+" g")
            Text("Valeur déclarée livrée : "+t.deliveredValueXaf+" FCFA — revenu non vérifié")
            val labels=mapOf("transportProof" to "Preuves transport","batchEvidence" to "Preuves transformation","environmentMeasure" to "Relevés environnement","financeReview" to "Bilans financiers locaux","studyEvidence" to "Formations liées","coachReview" to "Bilans Coach","labReview" to "Expériences liées")
            t.crossWave.counts.forEach{(key,count)->Text((labels[key]?:key)+" : "+count)}
            t.crossWave.environment.forEach{e->Text((mapOf("water" to "Eau","energy" to "Énergie","waste" to "Déchets","fuel" to "Carburant")[e.metric]?:e.metric)+" : "+e.declaredTotal+" "+e.unit+" · "+(if(e.source=="estimated")"estimations" else "mesures déclarées")+" · somme historique non vérifiée ("+e.count+" relevés)")}
            Text("Pointages locaux : "+NativeWorkforce.minutes(s,farm.id)+" min · "+s.nativeAttendance.count{it.farmId==farm.id}+" relevés")
            Text("Achats réceptionnés : "+s.nativePurchases.count{it.farmId==farm.id&&it.received})
            Text("Dossiers Doctor ouverts : "+s.nativeCare.count{x->x.farmId==farm.id&&s.nativeCareClosures.none{it.farmId==farm.id&&it.caseId==x.id}})
            Text("Intrants : "+s.nativeInputs.count{it.farmId==farm.id}+" références · "+s.ledgerEntries.count{it.farmId==farm.id}+" écritures locales")
            Text("Prochaine action proposée : "+t.next);Text("Prévisions, diagnostic et paiements vérifiés indisponibles")
        }}}
        if(s.farms.isEmpty())item{Text("Créez d'abord une exploitation.")}
    }
}
