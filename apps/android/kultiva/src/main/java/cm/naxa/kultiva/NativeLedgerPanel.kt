package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.util.UUID
import java.util.Locale
@Composable fun NativeLedgerPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var debit by rememberSaveable{mutableStateOf("")};var credit by rememberSaveable{mutableStateOf("")};var amount by rememberSaveable{mutableStateOf("")};var confirm by rememberSaveable{mutableStateOf(false)}
 fun send(kind:String,original:String=""){submit(FarmCommand(UUID.randomUUID().toString(),kind,farmId,UUID.randomUUID().toString(),name=debit.trim().uppercase(Locale.ROOT),type=credit.trim().uppercase(Locale.ROOT),date=date,reference=ref,studioValue=amount.toLongOrNull()?:0,plotId=original))}
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Journal local en partie double",style=MaterialTheme.typography.titleLarge)
  Text("Écritures déclarées, non certifiées. Aucun paiement confirmé.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")})
  OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence comptable")})
  OutlinedTextField(debit,{debit=it.take(20)},label={Text("Compte débit")})
  OutlinedTextField(credit,{credit=it.take(20)},label={Text("Compte crédit")})
  OutlinedTextField(amount,{amount=it.take(16)},label={Text("Montant entier FCFA")})
  Button(enabled=enabled,onClick={send("ledger.post")}){Text("Enregistrer une écriture équilibrée")}
  OutlinedButton(enabled=enabled,onClick={confirm=true}){Text("Clôturer jusqu’à cette date")}
  if(confirm)AlertDialog(onDismissRequest={confirm=false},title={Text("Clôture définitive")},text={Text("Les nouvelles écritures jusqu’à cette date seront refusées.")},confirmButton={TextButton(enabled=enabled,onClick={confirm=false;send("ledger.close")}){Text("Confirmer")}},dismissButton={TextButton(onClick={confirm=false}){Text("Annuler")}})
  NativeLedger.deliverySources(s,farmId).forEach{x->
   Text("Livraison "+x.reference+" · "+x.amountXaf+" FCFA · "+(if(x.recognized)"déjà journalisée (historique)" else "à rapprocher"))
   if(!x.recognized)OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(UUID.randomUUID().toString(),"ledger.delivery",farmId,UUID.randomUUID().toString(),name=debit.trim().uppercase(Locale.ROOT),type=credit.trim().uppercase(Locale.ROOT),date=date,reference=ref,plotId=x.orderId,studioSecond=x.part.toLong()))}){Text("Journaliser cette livraison (créance déclarée)")}
  }
  NativeLedger.distributionSources(s,farmId).forEach{x->
   Text("Distribution "+x.reference+" · coût déclaré "+x.amountXaf+" FCFA · "+(if(x.recognized)"déjà journalisé" else if(x.amountXaf==0L)"arrondi à zéro" else "à journaliser"))
   if(!x.recognized&&x.amountXaf>0)OutlinedButton(enabled=enabled,onClick={send("ledger.distribution",x.allocationId)}){Text("Journaliser le coût de distribution")}
  }
  val value=NativeStockValue.calculate(s,farmId)
  Text("Valeur directe résiduelle des lots d’achat : "+value.remainingXaf+" FCFA")
  value.lots.forEach{Text(it.reference+" · "+it.remaining+" g · "+it.remainingXaf+" FCFA · "+(it.location?:"emplacement non renseigné ou réparti"))}
  value.byLocation.forEach{Text("Emplacement "+(it.location?:"non renseigné")+" · valeur directe "+it.remainingXaf+" FCFA · "+it.lotCount+" lots valorisés")}
  if(value.unknownLots>0||value.untrackedItems>0)Text("Valeur inconnue : "+value.unknownLots+" lots sans coût et "+value.untrackedItems+" articles non entièrement tracés.")
  if(value.invalidLots>0)Text("Lots à rapprocher, exclus : "+value.invalidLots)
  Text("Coûts indirects exclus ; inventaire comptable complet non certifié.")
  NativeLedger.balances(s,farmId).forEach{(code,balance)->Text("$code : $balance FCFA (solde débiteur net)")}
  s.ledgerEntries.filter{it.farmId==farmId}.forEach{e->Text(e.date+" · "+e.reference+" · "+e.debit+" / "+e.credit+" · "+e.amountXaf+" FCFA");if(e.reversalOf==null&&s.ledgerEntries.none{it.farmId==farmId&&it.reversalOf==e.id})OutlinedButton(enabled=enabled,onClick={send("ledger.reverse",e.id)}){Text("Contrepasser "+e.reference)}}
  s.ledgerClosures.filter{it.farmId==farmId}.forEach{Text("Période clôturée au "+it.date+" · "+it.reference)}
 }
}
