package cm.naxa.kultiva

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.util.UUID
import kotlinx.coroutines.launch

private fun uid()=UUID.randomUUID().toString()
@Composable fun FarmScreen(state:FarmState,enabled:Boolean,commit:suspend (FarmCommand)->String?,page:String="cycles"){
    var error by rememberSaveable{mutableStateOf<String?>(null)}
    var form by rememberSaveable{mutableStateOf("")}
    var farmId by rememberSaveable{mutableStateOf("")}
    var plotId by rememberSaveable{mutableStateOf("")}
    var cycleId by rememberSaveable{mutableStateOf("")}
    var text by rememberSaveable{mutableStateOf("")}
    var secondary by rememberSaveable{mutableStateOf("")}
    var date by rememberSaveable{mutableStateOf("")}
    var structure by rememberSaveable{mutableStateOf("individual")}
    var eventType by rememberSaveable{mutableStateOf("observation")}
    fun start(kind:String){text="";secondary="";date="";form=kind;error=null}
    val scope=rememberCoroutineScope()
    var saving by remember { mutableStateOf(false) }
    fun submit(c:FarmCommand){if(saving)return;saving=true;scope.launch{try{error=commit(c);if(error==null)form=""}finally{saving=false}}}
    val farm=state.farms.find{it.id==farmId}
    val plot=state.plots.find{it.id==plotId&&it.farmId==farmId}
    val cycle=state.cycles.find{it.id==cycleId&&it.farmId==farmId&&it.end==null}
    if(form.isNotEmpty())AlertDialog(onDismissRequest={form=""},title={Text(when(form){"farm"->"Nouvelle exploitation";"plot"->"Nouvelle parcelle";"cycle"->"Nouveau cycle";"close"->"Clôturer le cycle";else->"Journal agricole"})},
        text={Column(Modifier.heightIn(max=420.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
            if(form!="close")OutlinedTextField(text,{text=it.take(120)},label={Text(if(form=="cycle")"Culture" else if(form=="event")"Note" else "Nom")})
            if(form=="farm")listOf("individual" to "Individuelle","family" to "Familiale","employer" to "Employeur","multisite" to "Multisite","cooperative" to "Coopérative","industry" to "Agro-industrie","institution" to "Institution").forEach{(key,name)->Row{RadioButton(structure==key,{structure=key});Text(name,Modifier.padding(top=12.dp))}}
            if(form=="plot"||form=="event"&&eventType!="observation")OutlinedTextField(secondary,{secondary=it.take(16)},label={Text(if(form=="plot")"Surface (m²)" else if(eventType=="expense")"Montant (FCFA)" else "Quantité (g)")})
            if(form in setOf("cycle","close","event"))OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")})
            error?.let{Text(it,color=MaterialTheme.colorScheme.error)}
        }},confirmButton={TextButton(enabled=enabled&&!saving,onClick={
            when(form){
                "farm"->{val id=uid();submit(FarmCommand(uid(),"farm.create",id,id,name=text,structure=structure))}
                "plot"->farm?.let{submit(FarmCommand(uid(),"plot.create",it.id,uid(),name=text,areaM2=secondary.toLongOrNull()?:0))}
                "cycle"->plot?.let{submit(FarmCommand(uid(),"cycle.create",it.farmId,uid(),plotId=it.id,crop=text,date=date))}
                "event"->cycle?.let{submit(FarmCommand(uid(),"event.record",it.farmId,uid(),name=text,cycleId=it.id,date=date,type=eventType,quantity=secondary.toLongOrNull(),unit=when(eventType){"expense"->"XAF";"harvest","input"->"g";else->null}))}
                "close"->cycle?.let{submit(FarmCommand(uid(),"cycle.close",it.farmId,it.id,date=date,expectedVersion=it.version))}
            }
        }){Text("Enregistrer")}},dismissButton={TextButton(onClick={form=""}){Text("Annuler")}})
    LazyColumn(state=rememberLazyListState(),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        item{Text(AgrNavigation.title("farm:"+page),style=MaterialTheme.typography.headlineMedium);if(state.farms.isEmpty()||page=="cycles")Button(enabled=enabled,onClick={start("farm")}){Text("Créer une exploitation")};if(state.farms.isNotEmpty())Text("Choisir une exploitation",style=MaterialTheme.typography.titleMedium)}
        items(state.farms,key={it.id}){f->OutlinedButton(onClick={farmId=f.id;plotId="";cycleId=""},modifier=Modifier.fillMaxWidth()){Text((if(farmId==f.id)"✓ " else "")+f.name)}}
        if(farm!=null){
            if(page=="ledger")item{NativeLedgerPanel(state,farm.id,enabled&&!saving,::submit)}
            if(page=="costs")item{NativeCycleCostsPanel(state,farm.id,enabled&&!saving,::submit)}
            if(page=="production")item{NativeProductionPanel(state,farm.id,enabled&&!saving,::submit)}
            if(page=="inputs")item{NativeInputLotsPanel(state,farm.id,enabled&&!saving,::submit)}
            if(page=="procurement")item{NativeProcurementPanel(state,farm.id,enabled&&!saving,::submit);if(form.isEmpty())error?.let{Text(it,color=MaterialTheme.colorScheme.error)}}
            if(page=="cycles"){
            item{Text("Parcelles",style=MaterialTheme.typography.titleLarge);Button(enabled=enabled,onClick={start("plot")}){Text("Nouvelle parcelle")}}
            items(state.plots.filter{it.farmId==farm.id},key={it.id}){p->OutlinedButton(onClick={plotId=p.id;cycleId=""},modifier=Modifier.fillMaxWidth()){Text((if(plotId==p.id)"✓ " else "")+p.name+" · "+p.areaM2+" m²")}}
            }
        }
        if(page=="cycles"&&plot!=null){
            item{Text("Cycles",style=MaterialTheme.typography.titleLarge);Button(enabled=enabled,onClick={start("cycle")}){Text("Ouvrir un cycle")}}
            items(state.cycles.filter{it.plotId==plot.id},key={it.id}){c->OutlinedButton(onClick={cycleId=c.id},enabled=c.end==null,modifier=Modifier.fillMaxWidth()){Text((if(cycleId==c.id)"✓ " else "")+c.crop+(if(c.end==null)" · Actif" else " · Clôturé"))}}
        }
        if(page=="cycles"&&cycle!=null){
            item{Text("Journal du cycle",style=MaterialTheme.typography.titleLarge);listOf("observation" to "Observation","harvest" to "Récolte","expense" to "Dépense","input" to "Intrant").forEach{(key,name)->OutlinedButton(enabled=enabled,onClick={eventType=key;start("event")},modifier=Modifier.fillMaxWidth()){Text(name)}};OutlinedButton(enabled=enabled,onClick={start("close")}){Text("Clôturer")}}
            items(state.events.filter{it.cycleId==cycle.id},key={it.id}){e->Text(e.date+" · "+e.note+(e.quantity?.let{" · "+it+" "+e.unit}?:""))}
        }
        if(!enabled)item{Text("Stockage local indisponible. Aucune écriture autorisée.",color=MaterialTheme.colorScheme.error)}
    }
}
