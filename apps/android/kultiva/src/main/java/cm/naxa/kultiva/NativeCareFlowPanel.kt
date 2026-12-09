package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeCareFlowPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var date by rememberSaveable{mutableStateOf("")};var note by rememberSaveable{mutableStateOf("")};var severity by rememberSaveable{mutableStateOf("")};var outcome by rememberSaveable{mutableStateOf("referred")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Doctor — suivi et clôture",style=MaterialTheme.typography.titleLarge);Text("Suivi déclaré, sans diagnostic ni guérison certifiée.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date du suivi")});OutlinedTextField(note,{note=it.take(120)},label={Text("Observation ou référence")});OutlinedTextField(severity,{severity=it.take(1)},label={Text("Intensité 0–5")})
  listOf("improved_declared" to "Amélioration déclarée","referred" to "Orienté vers un expert","stopped" to "Suivi arrêté").forEach{(v,l)->OutlinedButton(onClick={outcome=v}){Text((if(outcome==v)"✓ " else "")+l)}}
  s.nativeCare.filter{it.farmId==farmId}.forEach{x->
   val closed=s.nativeCareClosures.find{it.farmId==farmId&&it.caseId==x.id};val rows=s.nativeCareFollowups.filter{it.farmId==farmId&&it.caseId==x.id}
   Text(x.subject+" · "+(closed?.outcome?:"Ouvert"))
   rows.forEach{Text(it.date+" · "+it.severity+"/5 · "+it.note)}
   if(closed==null){Button(enabled=enabled,onClick={submit(FarmCommand(id(),"careflow.followup",farmId,id(),plotId=x.id,date=date,reference=note,studioValue=severity.toLongOrNull()?:-1))}){Text("Consigner le suivi")}
    OutlinedButton(enabled=enabled&&rows.isNotEmpty(),onClick={submit(FarmCommand(id(),"careflow.close",farmId,id(),plotId=x.id,date=date,reference=note,type=outcome))}){Text("Clôturer le dossier")}}
   else Text("Clôture déclarée, guérison non vérifiée.")
  }
 }
}
