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
  val landUri=androidx.compose.ui.platform.LocalUriHandler.current
  OutlinedButton(onClick={runCatching{landUri.openUri(NativeProductionOperations.LOYABLE_TERRAIN)}}){Text("Source foncière LOYABLE · choisir Terrain")}
  Text("Academy et projet agricole",style=MaterialTheme.typography.titleLarge);Text("Plan de formation local, achèvement déclaré sans diplôme. Liaison du projet Coach au cycle après préparation.")
  OutlinedTextField(learner,{learner=it.take(120)},label={Text("Alias apprenant")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date / échéance")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")})
  NativeAcademy.questions.forEach{q->Button(enabled=enabled&&farmId.isNotEmpty(),onClick={submit(FarmCommand(id(),"learningflow.plan",farmId,id(),name=learner,type=q.topic,date=date,reference=ref))}){Text("Planifier : "+q.topic)}}
  s.nativeStudyPlans.filter{it.farmId==farmId}.forEach{p->
   val attempts=s.nativePlanAttempts.filter{it.farmId==farmId&&it.planId==p.id};val last=attempts.lastOrNull()
   Text(p.topic+" · "+p.learner+" · "+(p.completedDate?:"Échéance "+p.due))
   Text("Tentatives : "+attempts.size+" · "+(if(last==null)"Non évalué" else if(last.correct)"Dernière réponse correcte" else "À revoir"))
   if(p.completedDate==null){
    val question=NativeAcademy.questions.find{it.topic==p.topic}
    if(question!=null){Text(question.question);question.choices.forEachIndexed{i,choice->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"learningflow.assess",farmId,id(),plotId=p.id,date=date,reference=ref,studioValue=i.toLong(),expectedVersion=p.version))}){Text(choice)}}}
    OutlinedButton(enabled=enabled&&last?.correct==true,onClick={submit(FarmCommand(id(),"learningflow.assessedComplete",farmId,p.id,date=date,reference=ref,expectedVersion=p.version))}){Text("Clôturer après évaluation")}
   }else Text("Achèvement déclaré, sans diplôme.")
  }
  s.nativeCoaches.filter{it.stage>=7&&s.nativeCoachLinks.none{l->l.coachId==it.id}}.forEach{coach->s.cycles.filter{it.farmId==farmId}.forEach{cy->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"learningflow.coachLink",farmId,id(),plotId=coach.id,cycleId=cy.id,date=date,reference=ref))}){Text("Relier "+coach.goal+" à "+cy.crop)}}}
  s.nativeCoachLinks.filter{it.farmId==farmId}.forEach{l->
   val cy=s.cycles.find{it.id==l.cycleId&&it.farmId==farmId}
   val value=NativeLearningFlow.coachProgress(s,farmId,l.coachId)
   Text("Projet "+(s.nativeCoaches.find{it.id==l.coachId}?.goal?:"")+" · cycle "+(cy?.crop?:"")+" · "+l.reference)
   if(cy!=null&&value!=null){
    Text("Suivi : "+value.observations+" observations ; "+value.careCases+" dossiers Doctor")
    Text("Récolte "+value.harvestG+" g · valeur livrée "+value.deliveredXaf+" FCFA")
    Text("Solde indicatif "+value.indicativeDifferenceXaf+" FCFA, non assimilable au bénéfice. Aucun avancement automatique.")
   }
  }
 }
}
