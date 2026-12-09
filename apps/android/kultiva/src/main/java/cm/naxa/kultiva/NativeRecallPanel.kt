package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import java.util.UUID
@Composable fun NativeRecallPanel(s:FarmState,enabled:Boolean,commit:suspend(FarmCommand)->String?){
 var date by rememberSaveable{mutableStateOf("")};var reason by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var selected by rememberSaveable{mutableStateOf("")};var error by rememberSaveable{mutableStateOf<String?>(null)};var busy by remember{mutableStateOf(false)}
 val scope=rememberCoroutineScope()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Rappel de lots",style=MaterialTheme.typography.titleLarge)
  Text("Blocage local permanent dans cette version. Aucune notification externe ni certification.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")})
  OutlinedTextField(reason,{reason=it.take(120)},label={Text("Motif du rappel")})
  OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")})
  s.events.filter{it.type=="harvest"&&it.unit=="g"}.forEach{h->
   val held=NativeRecall.held(s,h.farmId,h.id)
   Text((s.farms.find{it.id==h.farmId}?.name?:"")+" · "+h.note+" · "+h.date)
   if(!held)OutlinedButton(enabled=enabled&&!busy,onClick={selected=h.id}){Text("Bloquer ce lot")}
   else {
    val r=s.nativeRecalls.first{it.farmId==h.farmId&&it.lotId==h.id};Text("Rappel actif : "+r.reason+" · "+r.reference,color=MaterialTheme.colorScheme.error)
    s.orders.filter{it.farmId==h.farmId&&it.lotId==h.id&&Commerce.deliveredG(it)>0}.forEach{Text("Livraison antérieure à suivre : "+it.buyerAlias+" · "+Commerce.deliveredG(it)+" g")}
    s.nativeBatches.filter{it.farmId==h.farmId&&it.lotId==h.id}.forEach{Text("Lot transformé concerné : "+it.product+" · "+it.outputG+" g")}
   }
  }
  if(selected.isNotEmpty())AlertDialog(onDismissRequest={selected=""},title={Text("Confirmer le rappel")},text={Text("Ce lot sera bloqué pour les nouvelles ventes, livraisons et transformations.")},confirmButton={TextButton(enabled=enabled&&!busy,onClick={
   val h=s.events.find{it.id==selected&&it.type=="harvest"};selected=""
   if(h!=null){busy=true;scope.launch{try{error=commit(FarmCommand(UUID.randomUUID().toString(),"recall.hold",h.farmId,UUID.randomUUID().toString(),lotId=h.id,date=date,name=reason,reference=ref))}finally{busy=false}}}
  }){Text("Confirmer")}},dismissButton={TextButton(onClick={selected=""}){Text("Annuler")}})
  error?.let{Text(it,color=MaterialTheme.colorScheme.error)}
 }
}
