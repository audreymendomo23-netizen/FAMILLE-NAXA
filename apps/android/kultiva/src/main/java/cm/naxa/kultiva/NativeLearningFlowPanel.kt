package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeLearningFlowPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var learner by rememberSaveable{mutableStateOf("")};var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Academy et projet agricole",style=MaterialTheme.typography.titleLarge);Text("Plan de formation local, achèvement déclaré sans diplôme. Liaison du projet Coach au cycle après préparation.")
  OutlinedTextField(learner,{learner=it.take(120)},label={Text("Alias apprenant")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date / échéance")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")})
  NativeAcademy.questions.forEach{q->Button(enabled=enabled&&farmId.isNotEmpty(),onClick={submit(FarmCommand(id(),"learningflow.plan",farmId,id(),name=learner,type=q.topic,date=date,reference=ref))}){Text("Planifier : "+q.topic)}}
  s.nativeStudyPlans.filter{it.farmId==farmId}.forEach{p->Text(p.topic+" · "+p.learner+" · "+(p.completedDate?:"Échéance "+p.due));if(p.completedDate==null)OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"learningflow.complete",farmId,p.id,date=date,reference=ref,expectedVersion=p.version))}){Text("Déclarer la formation suivie")}}
  s.nativeCoaches.filter{it.stage>=7&&s.nativeCoachLinks.none{l->l.coachId==it.id}}.forEach{coach->s.cycles.filter{it.farmId==farmId}.forEach{cy->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"learningflow.coachLink",farmId,id(),plotId=coach.id,cycleId=cy.id,date=date,reference=ref))}){Text("Relier "+coach.goal+" à "+cy.crop)}}}
  s.nativeCoachLinks.filter{it.farmId==farmId}.forEach{l->Text("Projet "+(s.nativeCoaches.find{it.id==l.coachId}?.goal?:"")+" · cycle "+(s.cycles.find{it.id==l.cycleId}?.crop?:"")+" · "+l.reference)}
 }
}
