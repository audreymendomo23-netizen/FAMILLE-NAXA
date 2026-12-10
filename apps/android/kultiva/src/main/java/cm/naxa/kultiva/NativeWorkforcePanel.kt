package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeWorkforcePanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var alias by rememberSaveable{mutableStateOf("")};var role by rememberSaveable{mutableStateOf("field_worker")};var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var start by rememberSaveable{mutableStateOf("")};var end by rememberSaveable{mutableStateOf("")};var consent by rememberSaveable{mutableStateOf(false)}
 var activity by rememberSaveable{mutableStateOf("")};var risk by rememberSaveable{mutableStateOf("")};var precaution by rememberSaveable{mutableStateOf("")};var safety by rememberSaveable{mutableStateOf(false)}
 fun id()=UUID.randomUUID().toString()
 fun minute(v:String):Long{val p=v.split(":");if(p.size!=2||p[0].length!=2||p[1].length!=2)return -1;val h=p[0].toLongOrNull()?:return -1;val m=p[1].toLongOrNull()?:return -1;return if(h in 0..23&&m in 0..59)h*60+m else -1}
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Équipes agricoles et pointage",style=MaterialTheme.typography.titleLarge);Text("Déclarations locales consenties, ni GPS, ni biométrie, ni paie.")
  OutlinedTextField(alias,{alias=it.take(120)},label={Text("Alias du collaborateur")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")})
  listOf("field_worker" to "Terrain","supervisor" to "Supervision","stock" to "Stock","finance" to "Finance","logistics" to "Logistique","technician" to "Technique").forEach{(v,l)->OutlinedButton(onClick={role=v}){Text((if(role==v)"✓ " else "")+l)}}
  Row{Checkbox(consent,{consent=it});Text("Consentement déclaré")}
  Button(enabled=enabled&&consent,onClick={submit(FarmCommand(id(),"workforce.staff",farmId,id(),name=alias,type=role,structure="consented",date=date,reference=ref));consent=false}){Text("Enregistrer le collaborateur")}
  OutlinedTextField(start,{start=it.take(5)},label={Text("Début HH:MM")});OutlinedTextField(end,{end=it.take(5)},label={Text("Fin HH:MM")})
  OutlinedTextField(activity,{activity=it.take(120)},label={Text("Activité prévue")});OutlinedTextField(risk,{risk=it.take(120)},label={Text("Risque identifié")});OutlinedTextField(precaution,{precaution=it.take(120)},label={Text("Mesure de prévention déclarée")});Row{Checkbox(safety,{safety=it});Text("Consignes de sécurité examinées")}
  Text("Prévention déclarative, non certifiée.")
  s.nativeStaff.filter{it.farmId==farmId}.forEach{x->Text(x.alias+" · "+(if(x.active)"Actif" else "Suspendu"))
   OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),if(x.active)"workforce.suspend" else "workforce.restore",farmId,x.id,date=date,reference=ref,expectedVersion=x.version))}){Text(if(x.active)"Suspendre" else "Réactiver")}
   if(x.active)Button(enabled=enabled&&consent,onClick={submit(FarmCommand(id(),"workforce.attendance",farmId,id(),plotId=x.id,date=date,reference=ref,structure="consented",studioValue=minute(start),studioSecond=minute(end)));consent=false}){Text("Enregistrer le pointage")}
   if(x.active)Button(enabled=enabled&&consent&&safety,onClick={submit(FarmCommand(id(),"workforce.assign",farmId,id(),plotId=x.id,date=date,reference=ref,structure="consented",type="safety_declared",name=activity,crop=risk,buyerAlias=precaution,studioValue=minute(start),studioSecond=minute(end)));consent=false;safety=false}){Text("Planifier une affectation")}
  }
  s.nativeWorkAssignments.filter{it.farmId==farmId}.forEach{x->Text(x.activity+" · "+x.date+" · "+x.status+" · "+x.risk+" / "+x.precaution);if(x.status=="planned")listOf("completed" to "Terminer","cancelled" to "Annuler").forEach{(to,label)->OutlinedButton(enabled=enabled&&consent,onClick={submit(FarmCommand(id(),"workforce.assignmentFinish",farmId,x.id,date=date,reference=ref,structure="confirmed",type=to,expectedVersion=x.version));consent=false}){Text(label)}}}
  Text(NativeWorkforce.minutes(s,farmId)+" minutes déclarées")
  s.nativeAttendance.filter{it.farmId==farmId}.takeLast(30).forEach{r->Text(r.date+" · "+(r.end-r.start)+" min · "+r.reference)}
 }
}
