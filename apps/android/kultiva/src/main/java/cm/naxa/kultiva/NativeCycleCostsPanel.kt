package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeCycleCostsPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var amount by rememberSaveable{mutableStateOf("")};var confirm by rememberSaveable{mutableStateOf(false)}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Coûts analytiques par cycle",style=MaterialTheme.typography.titleLarge)
  Text("Coût indirect distinct déclaré. Aucune nouvelle écriture ; différence indicative, ni bénéfice certifié ni encaissement.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence analytique")});OutlinedTextField(amount,{amount=it.take(16)},label={Text("Montant FCFA")})
  Row{Checkbox(confirm,{confirm=it});Text("Coût distinct des dépenses directes déjà saisies")}
  val sources=NativeCycleCosts.sources(s,farmId)
  s.cycles.filter{it.farmId==farmId}.forEach{cy->
   val v=NativeCycleCosts.summary(s,farmId,cy.id)
   if(v!=null){Text(cy.crop+" · livré "+v.deliveredXaf+" · dépenses "+v.directXaf+" · indirect "+v.indirectXaf+" · différence indicative "+v.indicativeDifferenceXaf+" FCFA");if(v.excludedAllocations>0)Text("Affectations exclues : "+v.excludedAllocations)}
   sources.filter{it.remainingXaf>0}.forEach{e->OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"costallocation.assign",farmId,id(),plotId=e.id,cycleId=cy.id,date=date,reference=ref,structure="distinct_declared",studioValue=amount.toLongOrNull()?:0));confirm=false}){Text("Affecter "+e.reference+" (reste "+e.remainingXaf+" FCFA)")}}
  }
 }
}
