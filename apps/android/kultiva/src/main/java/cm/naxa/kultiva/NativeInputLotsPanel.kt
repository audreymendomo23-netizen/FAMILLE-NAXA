package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeInputLotsPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var code by rememberSaveable{mutableStateOf("")};var date by rememberSaveable{mutableStateOf("")};var expiry by rememberSaveable{mutableStateOf("")};var supplier by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var qty by rememberSaveable{mutableStateOf("")}
 var destination by rememberSaveable{mutableStateOf("")};var confirmed by rememberSaveable{mutableStateOf(false)}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Lots et péremptions",style=MaterialTheme.typography.titleLarge);Text("Sortie FEFO à la date déclarée. Stock historique non tracé distinct.")
  OutlinedTextField(code,{code=it.take(120)},label={Text("Numéro de lot")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date du mouvement")});OutlinedTextField(expiry,{expiry=it.take(10)},label={Text("Péremption")});OutlinedTextField(supplier,{supplier=it.take(120)},label={Text("Fournisseur")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")});OutlinedTextField(qty,{qty=it.take(16)},label={Text("Quantité")})
  OutlinedTextField(destination,{destination=it.take(120)},label={Text("Nouvel emplacement physique (alias)")})
  Row{Checkbox(checked=confirmed,onCheckedChange={confirmed=it});Text("Confirmer le transfert déclaré")}
  s.nativeInputs.filter{it.farmId==farmId}.forEach{x->
   Text(x.name+" · "+x.quantity+" "+x.unit+" · non tracé "+NativeInputLots.untracked(s,x))
   fun send(kind:String,lot:String,cycle:String=""){submit(FarmCommand(id(),kind,farmId,lot,plotId=x.id,cycleId=cycle,name=code,crop=expiry,buyerAlias=supplier,date=date,reference=ref,studioValue=qty.toLongOrNull()?:0,expectedVersion=x.version))}
   Button(enabled=enabled,onClick={send("inputlot.receive",id())}){Text("Réceptionner un lot")}
   s.nativeInputLots.filter{it.farmId==farmId&&it.inputId==x.id}.forEach{l->
    Text(l.code+" · "+l.remaining+" "+x.unit+" · échéance "+l.expiry+"")
    s.nativeLotMoves.filter{it.farmId==farmId&&it.lotId==l.id&&it.type in setOf("relocation","transfer")}.forEach{Text(it.date+" · "+(it.origin?:"non renseigné")+" → "+it.destination+" · "+it.reference)}
    NativeInputLots.locations(s,l).filter{it.quantity>0}.forEach{loc->
     val alias=loc.location?:"non renseigné";Text(alias+" · "+loc.quantity+" "+x.unit)
     OutlinedButton(enabled=enabled&&confirmed,onClick={submit(FarmCommand(id(),"inputlot.transfer",farmId,l.id,plotId=x.id,name=destination,buyerAlias=loc.location?:"",date=date,reference=ref,studioValue=qty.toLongOrNull()?:0,structure="confirmed",expectedVersion=x.version));confirmed=false}){Text("Transférer depuis "+alias)}
     fun withdraw(kind:String,cycle:String=""){submit(FarmCommand(id(),kind,farmId,l.id,plotId=x.id,cycleId=cycle,offerId=loc.location?:"",date=date,reference=ref,studioValue=qty.toLongOrNull()?:0,structure="location_selected",expectedVersion=x.version))}
     OutlinedButton(enabled=enabled,onClick={withdraw("inputlot.loss")}){Text("Déclarer une perte depuis "+alias)}
     s.cycles.filter{it.farmId==farmId&&it.end==null}.forEach{cy->OutlinedButton(enabled=enabled,onClick={withdraw("inputlot.issue",cy.id)}){Text("Utiliser depuis "+alias+" pour "+cy.crop)}}
    }
   }
  }
 }
}
