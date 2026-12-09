package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeHerdSafetyPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var date by rememberSaveable{mutableStateOf("")};var end by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var reason by rememberSaveable{mutableStateOf("")};var qty by rememberSaveable{mutableStateOf("")};var release by rememberSaveable{mutableStateOf("")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Sécurité sanitaire des cheptels",style=MaterialTheme.typography.titleLarge)
  Text("Délai et avis vétérinaire déclarés. Sorties bloquées jusqu’à levée explicite. Aucune autorisation de vente.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date sanitaire")});OutlinedTextField(end,{end=it.take(10)},label={Text("Fin minimale déclarée")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence vétérinaire")});OutlinedTextField(reason,{reason=it.take(120)},label={Text("Motif sanitaire")});OutlinedTextField(qty,{qty=it.take(16)},label={Text("Quantité de produit")})
  s.nativeHerds.filter{it.farmId==farmId}.forEach{h->
   Text(h.name)
   listOf("quarantine" to "Déclarer une quarantaine","withdrawal" to "Déclarer un délai d’attente").forEach{(v,l)->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"health.hold",farmId,id(),plotId=h.id,date=date,crop=end,type=v,name=reason,reference=ref))}){Text(l)}}
   listOf("eggs" to "Consigner la ponte (pièces)","milk" to "Consigner le lait (ml)").forEach{(v,l)->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"health.product",farmId,id(),plotId=h.id,date=date,type=v,reference=ref,studioValue=qty.toLongOrNull()?:0))}){Text(l)}}
   s.healthHolds.filter{it.farmId==farmId&&it.herdId==h.id}.forEach{x->Text(x.reason+" · "+(x.releaseDate?:"Blocage actif, fin minimale "+x.notBefore));if(x.releaseDate==null)OutlinedButton(enabled=enabled,onClick={release=x.id}){Text("Déclarer la levée vétérinaire")}}
   s.animalProducts.filter{it.farmId==farmId&&it.herdId==h.id}.forEach{x->Text(x.date+" · "+x.quantity+" "+x.unit+" · "+(if(x.heldAtRecord||NativeHerdSafety.blocked(s,farmId,h.id,x.date))"Sous blocage" else "Non certifié"))}
  }
  if(release.isNotEmpty())AlertDialog(onDismissRequest={release=""},title={Text("Levée déclarée")},text={Text("Confirmer l’autorisation et la référence vétérinaires déclarées ?")},confirmButton={TextButton(enabled=enabled,onClick={submit(FarmCommand(id(),"health.release",farmId,release,date=date,type="confirmed",reference=ref));release=""}){Text("Confirmer")}},dismissButton={TextButton(onClick={release=""}){Text("Annuler")}})
 }
}
