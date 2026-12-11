package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import java.util.UUID
private fun sid()=UUID.randomUUID().toString()
@Composable fun NativeStudioScreen(s:FarmState,enabled:Boolean,commit:suspend (FarmCommand)->String?,openBackup:()->Unit,openTwin:()->Unit,page:String="guides"){
    val scope=rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    var farmId by rememberSaveable { mutableStateOf("") }
    var title by rememberSaveable { mutableStateOf("") }
    var seeds by rememberSaveable { mutableStateOf("") }
    var germinated by rememberSaveable { mutableStateOf("") }
    var goal by rememberSaveable { mutableStateOf("") }
    var budget by rememberSaveable { mutableStateOf("") }
    var ref by rememberSaveable { mutableStateOf("") }
    var waterCycle by rememberSaveable { mutableStateOf("") }
    var waterMl by rememberSaveable { mutableStateOf("") }
    var waterRef by rememberSaveable { mutableStateOf("") }
    var waterDate by rememberSaveable { mutableStateOf(java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(java.util.Date())) }
    var careSubject by rememberSaveable { mutableStateOf("") }
    var careSymptoms by rememberSaveable { mutableStateOf("") }
    var careSpread by rememberSaveable { mutableStateOf("unknown") }
    var careOnset by rememberSaveable { mutableStateOf("unknown") }
    var careWaterChange by rememberSaveable { mutableStateOf("unknown") }
    var careSeverity by rememberSaveable { mutableStateOf("") }
    var nurseryCrop by rememberSaveable { mutableStateOf("") }
    var nurseryLot by rememberSaveable { mutableStateOf("") }
    var nurseryCount by rememberSaveable { mutableStateOf("") }
    var nurseryDelta by rememberSaveable { mutableStateOf("") }
    var nurseryRef by rememberSaveable { mutableStateOf("") }
    var nurseryReason by rememberSaveable { mutableStateOf("mortality") }
    var knowledgeQuestion by rememberSaveable { mutableStateOf("") }
    var checked by rememberSaveable { mutableStateOf(false) }
    fun submit(c:FarmCommand){if(!enabled||busy)return;busy=true;scope.launch{try{error=commit(c)}finally{busy=false}}}
    LazyColumn(contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        item{Text(AgrNavigation.title("studio:"+page),style=MaterialTheme.typography.headlineMedium);error?.let{Text(it,color=MaterialTheme.colorScheme.error)}}
        if(page in setOf("protocol","sectors","nursery","care","learning")){
            item{Text("Choisir une exploitation",style=MaterialTheme.typography.titleMedium)}
            items(s.farms,key={"context-"+it.id}){f->OutlinedButton(onClick={farmId=f.id},modifier=Modifier.fillMaxWidth()){Text((if(farmId==f.id)"✓ " else "")+f.name)}}
            if(s.farms.isEmpty())item{Text("Créez d'abord une exploitation.")}
        }
        if(page=="doctor"){
            item{Text("Choisir le cycle",style=MaterialTheme.typography.titleMedium);OutlinedTextField(waterDate,{waterDate=it.take(10)},label={Text("Date AAAA-MM-JJ")})}
        items(s.cycles.filter{it.end==null},key={"water-cycle-"+it.id}){cy->OutlinedButton(onClick={waterCycle=cy.id}){Text((if(waterCycle==cy.id)"✓ " else "")+cy.crop+" · "+(s.farms.find{it.id==cy.farmId}?.name?:""))}}
        }
        if(page=="libraryEvidence"){
        item{ScientificEvidencePanel("Bibliothèque")}
        }
        if(page=="twinEvidence"){
        item{ScientificEvidencePanel("Farm Twin")}
        }
        if(page=="guides"){
        item{Text("Recherche agricole hors connexion",style=MaterialTheme.typography.titleLarge);OutlinedTextField(knowledgeQuestion,{knowledgeQuestion=it.take(500)},label={Text("Question agricole")});if(knowledgeQuestion.isNotBlank()&&NativeAgriculturalSearch.search(knowledgeQuestion).isEmpty())Text("Aucune fiche pertinente : demander conseil.")}
        items(NativeAgriculturalSearch.search(knowledgeQuestion),key={"result-"+it.topic}){c->Card{Column(Modifier.padding(12.dp)){Text(c.title);c.steps.forEach{Text(it)};Text("Sources externes, connexion requise");c.sources.forEach{Text(it)}}}}
        item{Text("Fiches pratiques AGRICOLTE",style=MaterialTheme.typography.titleLarge);Text("Guides de documentation hors connexion, non validés scientifiquement.")}
        items(NativeKnowledge.cards,key={"knowledge-"+it.topic}){c->Card{Column(Modifier.padding(12.dp)){Text(c.title);c.steps.forEach{Text(it)};Text("Sources externes (connexion requise)");c.sources.forEach{Text(it)}}}}
        }
        if(page=="academyEvidence"){
        item{ScientificEvidencePanel("Academy")}
        }
        if(page=="quiz"){
        item{Text("Quiz de compréhension",style=MaterialTheme.typography.titleLarge);Text("Évaluation locale, sans diplôme.")}
        items(NativeAcademy.questions,key={"quiz-"+it.topic}){q->Card{Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){Text(q.question);s.academyAttempts.lastOrNull{it.topic==q.topic}?.let{Text(if(it.correct)"Dernière réponse correcte." else "Dernière réponse à revoir.")};q.choices.forEachIndexed{i,v->OutlinedButton(enabled=enabled&&!busy,onClick={submit(FarmCommand(sid(),"native.quiz","personal",sid(),name=q.topic,date=java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(java.util.Date()),studioValue=i.toLong()))}){Text(v)}}}}}
        }
        if(page=="labEvidence"){
        item{ScientificEvidencePanel("Laboratoire")}
        }
        if(page=="germination"){
        item{Text("Laboratoire — germination hypothétique",style=MaterialTheme.typography.titleLarge)}
        items(s.farms,key={"farm-"+it.id}){f->OutlinedButton(onClick={farmId=f.id}){Text((if(farmId==f.id)"✓ " else "")+f.name)}}
        item{
            OutlinedTextField(title,{title=it.take(120)},label={Text("Titre de l'essai")})
            OutlinedTextField(seeds,{seeds=it.take(16)},label={Text("Graines")})
            OutlinedTextField(germinated,{germinated=it.take(16)},label={Text("Graines germées hypothétiques")})
            Button(enabled=enabled&&!busy&&s.farms.any{it.id==farmId},onClick={submit(FarmCommand(sid(),"native.germination",farmId,sid(),name=title,studioValue=seeds.toLongOrNull()?:-1,studioSecond=germinated.toLongOrNull()?:-1))}){Text("Enregistrer l'hypothèse")}
        }
        items(s.nativeTrials,key={"trial-"+it.id}){t->Card{Column(Modifier.padding(12.dp)){Text(t.title);Text("${t.rateBp/100.0} % hypothétiques, non prédictifs")}}}
        }
        if(page=="protocol"){
        item{NativeLabProtocolPanel(s,farmId,enabled&&!busy,::submit)}
        }
        if(page=="sectors"){
        item{NativeSectorPanel(s,farmId,enabled&&!busy,::submit)}
        }
        if(page=="nursery"){
        item{Text("Pépinières",style=MaterialTheme.typography.titleLarge);Text("Date commune aux observations : "+waterDate);OutlinedTextField(nurseryCrop,{nurseryCrop=it.take(120)},label={Text("Culture de pépinière")});OutlinedTextField(nurseryLot,{nurseryLot=it.take(120)},label={Text("Lot de semences")});OutlinedTextField(nurseryCount,{nurseryCount=it.take(16)},label={Text("Plants disponibles")});Button(enabled=enabled&&!busy&&s.farms.any{it.id==farmId},onClick={submit(FarmCommand(sid(),"native.nursery",farmId,sid(),crop=nurseryCrop,reference=nurseryLot,date=waterDate,studioValue=nurseryCount.toLongOrNull()?:-1))}){Text("Ouvrir une pépinière")}}
        item{OutlinedTextField(nurseryDelta,{nurseryDelta=it.take(16)},label={Text("Quantité à déplacer ou perdue")});OutlinedTextField(nurseryRef,{nurseryRef=it.take(120)},label={Text("Justificatif pépinière")});listOf("mortality" to "Mortalité","damage" to "Dommage","other" to "Autre").forEach{(v,l)->OutlinedButton(onClick={nurseryReason=v}){Text((if(nurseryReason==v)"✓ " else "")+l)}}}
        items(s.nativeNurseries.filter{it.farmId==farmId},key={"nursery-"+it.id}){n->Card{Column(Modifier.padding(12.dp)){Text(n.crop+" · "+n.remaining+"/"+n.initial+" plants");Text(n.seedLot);Button(enabled=enabled&&!busy&&n.remaining>0,onClick={submit(FarmCommand(sid(),"native.nursery.loss",n.farmId,n.id,date=waterDate,type=nurseryReason,reference=nurseryRef,studioValue=nurseryDelta.toLongOrNull()?:-1,expectedVersion=n.version))}){Text("Déclarer une perte")};s.cycles.filter{it.farmId==n.farmId&&it.end==null&&it.crop.trim().equals(n.crop,ignoreCase=true)}.forEach{cy->OutlinedButton(enabled=enabled&&!busy&&n.remaining>0,onClick={submit(FarmCommand(sid(),"native.nursery.move",n.farmId,n.id,cycleId=cy.id,date=waterDate,reference=nurseryRef,studioValue=nurseryDelta.toLongOrNull()?:-1,expectedVersion=n.version))}){Text("Transférer vers "+cy.crop+" · "+(s.plots.find{it.id==cy.plotId}?.name?:cy.plotId))}};n.moves.forEach{Text(it.date+" · "+it.count+" · "+it.reason)}}}}
        }
        if(page=="irrigation"){
        item{Text("Irrigation déclarée",style=MaterialTheme.typography.titleLarge)}
        items(s.cycles.filter{it.end==null},key={"water-cycle-"+it.id}){cy->OutlinedButton(onClick={waterCycle=cy.id}){Text((if(waterCycle==cy.id)"✓ " else "")+cy.crop+" · "+(s.farms.find{it.id==cy.farmId}?.name?:""))}}
        item{OutlinedTextField(waterMl,{waterMl=it.take(16)},label={Text("Eau apportée (ml)")});OutlinedTextField(waterDate,{waterDate=it.take(10)},label={Text("Date AAAA-MM-JJ")});OutlinedTextField(waterRef,{waterRef=it.take(120)},label={Text("Référence de mesure")});Button(enabled=enabled&&!busy&&s.cycles.any{it.id==waterCycle&&it.end==null},onClick={val cy=s.cycles.firstOrNull{it.id==waterCycle&&it.end==null};if(cy!=null)submit(FarmCommand(sid(),"native.irrigation",cy.farmId,sid(),cycleId=cy.id,date=waterDate,reference=waterRef,studioValue=waterMl.toLongOrNull()?:-1))}){Text("Consigner l'irrigation")}}
        items(s.nativeWater,key={"water-"+it.id}){x->Text("${x.ml} ml déclarés · ${x.date}")}
        }
        if(page=="doctorEvidence"){
        item{ScientificEvidencePanel("Doctor IA")}
        }
        if(page=="doctor"){
        item{Text("Doctor — observation locale",style=MaterialTheme.typography.titleLarge);Text("Sélectionnez un cycle. Aucun diagnostic automatique.");OutlinedTextField(careSubject,{careSubject=it.take(120)},label={Text("Sujet")});OutlinedTextField(careSymptoms,{careSymptoms=it.take(120)},label={Text("Symptômes déclarés")});OutlinedTextField(careSeverity,{careSeverity=it.take(1)},label={Text("Intensité 0–5")});Text("Étendue");listOf("unknown" to "Inconnue","one" to "Un sujet","several" to "Plusieurs sujets","widespread" to "Très étendue").forEach{(v,l)->OutlinedButton(onClick={careSpread=v}){Text((if(careSpread==v)"✓ " else "")+l)}};Text("Évolution");listOf("unknown" to "Inconnue","recent" to "Récente","ongoing" to "Persistante").forEach{(v,l)->OutlinedButton(onClick={careOnset=v}){Text((if(careOnset==v)"✓ " else "")+l)}};Text("Changement d’arrosage");listOf("unknown" to "Inconnu","yes" to "Oui","no" to "Non").forEach{(v,l)->OutlinedButton(onClick={careWaterChange=v}){Text((if(careWaterChange==v)"✓ " else "")+l)}};Button(enabled=enabled&&!busy&&s.cycles.any{it.id==waterCycle&&it.end==null},onClick={val cy=s.cycles.firstOrNull{it.id==waterCycle&&it.end==null};if(cy!=null)submit(FarmCommand(sid(),"native.care",cy.farmId,sid(),cycleId=cy.id,date=waterDate,name=careSubject,reference=careSymptoms,studioValue=careSeverity.toLongOrNull()?:-1,careSpread=careSpread,careOnset=careOnset,careWaterChange=careWaterChange))}){Text("Consigner l'observation")}}
        items(s.nativeCare,key={"care-"+it.id}){x->Card{Column(Modifier.padding(12.dp)){Text(x.subject+" · "+x.date);Text(x.symptoms+" · "+x.severity+"/5");Text(if(NativeStudio.carePriority(x.severity,x.spread)=="prompt_review")"Demander rapidement un avis qualifié." else "Documenter le suivi.");Text("Informations à préciser : "+listOf(x.spread,x.onset,x.waterChange).count{it=="unknown"});Text("Diagnostic non établi.");NativeKnowledge.cards.find{it.topic=="health"}?.sources?.forEach{Text(it)}}}}
        }
        if(page=="expertsEvidence"){
        item{ScientificEvidencePanel("Experts")}
        }
        if(page=="care"){
        item{NativeCareFlowPanel(s,farmId,enabled&&!busy,::submit)}
        }
        if(page=="learning"){
        item{NativeLearningFlowPanel(s,farmId,enabled&&!busy,::submit)}
        }
        if(page=="coachEvidence"){
        item{ScientificEvidencePanel("Coach IA")}
        }
        if(page=="coach"){
        item{Text("Startup Coach",style=MaterialTheme.typography.titleLarge);OutlinedTextField(goal,{goal=it.take(120)},label={Text("Objectif agricole")});OutlinedTextField(budget,{budget=it.take(16)},label={Text("Budget FCFA")});Button(enabled=enabled&&!busy,onClick={submit(FarmCommand(sid(),"native.coach.create","personal",sid(),name=goal,studioValue=budget.toLongOrNull()?:-1))}){Text("Créer mon projet")}}
        items(s.nativeCoaches,key={"coach-"+it.id}){x->Card{Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){Text(x.goal);Text("${x.stage}/12 étapes déclarées");Text(NativeStudio.stages.getOrNull(x.stage)?:"Terminé");if(x.stage<12){OutlinedTextField(ref,{ref=it.take(120)},label={Text("Justificatif déclaré")});if(x.stage==2){Row{Checkbox(checked,{checked=it});Text("Vérifications foncières effectuées")}};Button(enabled=enabled&&!busy&&ref.isNotBlank()&&(x.stage!=2||checked),onClick={submit(FarmCommand(sid(),"native.coach.advance","personal",x.id,expectedVersion=x.version,reference=ref,type=if(checked)"land_checked" else ""));checked=false;ref=""}){Text("Valider l'étape")}}}}}
        }
    }
}
