package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
import java.util.Locale
@Composable fun NativeProcurementPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var lotCode by rememberSaveable{mutableStateOf("")};var expiry by rememberSaveable{mutableStateOf("")};var name by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var date by rememberSaveable{mutableStateOf("")};var qty by rememberSaveable{mutableStateOf("")};var amount by rememberSaveable{mutableStateOf("")};var supplier by rememberSaveable{mutableStateOf("")};var debit by rememberSaveable{mutableStateOf("")};var credit by rememberSaveable{mutableStateOf("")};var unit by rememberSaveable{mutableStateOf("g")};var cycle by rememberSaveable{mutableStateOf("")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Stocks et achats coopératifs",style=MaterialTheme.typography.titleLarge)
  Text("Stock local, réceptions partielles et dette déclarée par tranche. Aucun paiement vérifié. Pour un achat, utiliser un scrutin clôturé favorable intitulé « Achat : produit ».")
  OutlinedTextField(name,{name=it.take(120)},label={Text("Produit")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("SKU ou référence")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")});OutlinedTextField(qty,{qty=it.take(16)},label={Text("Quantité")});OutlinedTextField(amount,{amount=it.take(16)},label={Text("Budget ou montant réel FCFA")});OutlinedTextField(supplier,{supplier=it.take(120)},label={Text("Fournisseur")});OutlinedTextField(debit,{debit=it.take(20)},label={Text("Compte stock")});OutlinedTextField(credit,{credit=it.take(20)},label={Text("Compte fournisseur")})
  listOf("g","ml","piece").forEach{u->OutlinedButton(onClick={unit=u}){Text((if(unit==u)"✓ " else "")+u)}}
  Button(enabled=enabled,onClick={submit(FarmCommand(id(),"stock.create",farmId,id(),name=name,unit=unit,date=date,reference=ref))}){Text("Créer un intrant")}
  s.cycles.filter{it.farmId==farmId&&it.end==null}.forEach{x->OutlinedButton(onClick={cycle=x.id}){Text((if(cycle==x.id)"✓ " else "")+x.crop)}}
  s.nativeInputs.filter{it.farmId==farmId}.forEach{x->
   Text(x.name+" · "+x.quantity+" "+x.unit+" · "+x.sku)
   listOf("receipt" to "Entrée de stock","issue" to "Sortie vers le cycle sélectionné","loss" to "Déclarer une perte").forEach{(v,l)->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"stock.move",farmId,x.id,type=v,name=supplier,date=date,reference=ref,cycleId=cycle,studioValue=qty.toLongOrNull()?:0,expectedVersion=x.version))}){Text(l)}}
  }
  s.coopVotes.filter{it.farmId==farmId&&it.closeDate!=null&&it.title.startsWith("Achat : ",ignoreCase=true)&&s.nativePurchases.none{p->p.farmId==farmId&&p.voteId==it.id}}.forEach{v->Text(v.title);Button(enabled=enabled,onClick={submit(FarmCommand(id(),"procurement.create",farmId,id(),plotId=v.id,name=name,date=date,reference=ref,studioValue=qty.toLongOrNull()?:0,studioSecond=amount.toLongOrNull()?:0))}){Text("Préparer l'achat approuvé")}}
  OutlinedTextField(lotCode,{lotCode=it.take(120)},label={Text("Numéro de lot fournisseur")})
  OutlinedTextField(expiry,{expiry=it.take(10)},label={Text("Péremption du lot")})
  s.nativePurchases.filter{it.farmId==farmId}.forEach{p->
   val receipts=NativeProcurement.receipts(s,p)
   Text(p.product+" · restant "+NativeProcurement.remainingG(s,p)+" g · budget restant "+NativeProcurement.remainingXaf(s,p)+" FCFA · "+(if(p.received)"Reçu, paiement non vérifié" else "À recevoir"))
   if(!p.received)s.nativeInputs.filter{it.farmId==farmId&&it.unit=="g"&&it.name.equals(p.product,ignoreCase=true)}.forEach{x->Button(enabled=enabled,onClick={submit(FarmCommand(id(),"procurement.receive",farmId,id(),plotId=p.id,lotId=x.id,quantity=qty.toLongOrNull()?:0,offerId=lotCode,crop=expiry,date=date,reference=ref,buyerAlias=supplier,name=debit.trim().uppercase(Locale.ROOT),type=credit.trim().uppercase(Locale.ROOT),studioValue=amount.toLongOrNull()?:0,expectedVersion=x.version))}){Text("Réceptionner et journaliser "+x.sku)}}
   receipts.forEach{r->
    val x=s.nativeInputs.find{it.id==r.inputId&&it.farmId==farmId};val allocated=s.nativeAllocations.filter{it.farmId==farmId&&it.purchaseId==p.id&&it.receiptId==r.id}.sumOf{it.quantityG}
    Text("Tranche "+r.reference+" · "+r.quantityG+" g · "+r.amountXaf+" FCFA · distribué "+allocated+" g")
    if(x!=null&&allocated<r.quantityG&&(if(r.physicalLotId==null)NativeInputLots.untracked(s,x) else s.nativeInputLots.find{it.id==r.physicalLotId&&it.farmId==farmId&&it.inputId==x.id}?.remaining?:0)>0)s.nativeMembers.filter{it.farmId==farmId&&it.groupId==p.groupId&&it.active}.forEach{m->val physical=s.nativeInputLots.find{it.id==r.physicalLotId&&it.farmId==farmId};val locations=physical?.let{NativeInputLots.locations(s,it).filter{loc->loc.quantity>0}}?:listOf(NativeInputLots.LocationQuantity(null,x.quantity));locations.forEach{loc->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"procurement.allocate",farmId,id(),plotId=p.id,lotId=r.id,buyerAlias=m.id,date=date,reference=ref,studioValue=qty.toLongOrNull()?:0,expectedVersion=x.version,offerId=loc.location?:"",structure=if(physical!=null)"location_selected" else ""))}){Text("Distribuer la tranche à "+m.alias+(if(physical!=null)" depuis "+(loc.location?:"non renseigné") else ""))}}}
   }
   if(p.received&&receipts.isEmpty()){
    val x=NativeProcurement.receivedInput(s,p)
    val allocated=s.nativeAllocations.filter{it.farmId==farmId&&it.purchaseId==p.id}.sumOf{it.quantityG}
    Text("Distribué : "+allocated+"/"+p.quantityG+" g ; aucune écriture automatique de paiement.")
    if(x!=null&&allocated<p.quantityG&&x.quantity>0)s.nativeMembers.filter{it.farmId==farmId&&it.groupId==p.groupId&&it.active}.forEach{m->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"procurement.allocate",farmId,id(),plotId=p.id,buyerAlias=m.id,date=date,reference=ref,studioValue=qty.toLongOrNull()?:0,expectedVersion=x.version))}){Text("Distribuer à "+m.alias)}}
   }
  }
  s.nativeInputMoves.filter{it.farmId==farmId}.takeLast(20).forEach{m->Text(m.date+" · "+m.type+" · "+m.quantity+" · "+m.reference)}
 }
}
