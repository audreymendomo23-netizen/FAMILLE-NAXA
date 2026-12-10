package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeEmploymentPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var title by rememberSaveable{mutableStateOf("")};var place by rememberSaveable{mutableStateOf("")};var slots by rememberSaveable{mutableStateOf("")};var date by rememberSaveable{mutableStateOf("")};var end by rememberSaveable{mutableStateOf("")};var alias by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var consent by rememberSaveable{mutableStateOf(false)}
 var skill by remember(farmId){mutableStateOf("")};var preferredPlace by remember(farmId){mutableStateOf("")};var available by remember(farmId){mutableStateOf("")};var matchingConsent by remember(farmId){mutableStateOf(false)}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Emploi agricole",style=MaterialTheme.typography.titleLarge);Text("Brouillons locaux et présélections déclarées. Aucun envoi JOBLY ni contrat de travail.")
  OutlinedTextField(title,{title=it.take(120)},label={Text("Intitulé")});OutlinedTextField(place,{place=it.take(120)},label={Text("Lieu")});OutlinedTextField(slots,{slots=it.take(5)},label={Text("Places")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date / début")});OutlinedTextField(end,{end=it.take(10)},label={Text("Fin")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")})
  Button(enabled=enabled,onClick={submit(FarmCommand(id(),"employment.job",farmId,id(),name=title,buyerAlias=place,date=date,crop=end,reference=ref,studioValue=slots.toLongOrNull()?:0))}){Text("Préparer une offre")}
  OutlinedTextField(alias,{alias=it.take(120)},label={Text("Alias candidat")});Row{Checkbox(consent,{consent=it});Text("Consentement déclaré")}
  Text("Recherche volontaire d'offres locales",style=MaterialTheme.typography.titleMedium)
  OutlinedTextField(skill,{skill=it.take(120)},label={Text("Compétence recherchée")});OutlinedTextField(preferredPlace,{preferredPlace=it.take(120)},label={Text("Localité souhaitée")});OutlinedTextField(available,{available=it.take(10)},label={Text("Disponible à partir du")})
  Row{Checkbox(matchingConsent,{matchingConsent=it});Text("Consentement à la recherche")}
  OutlinedButton(onClick={matchingConsent=false;skill="";preferredPlace="";available=""}){Text("Retirer le consentement et effacer la recherche")}
  val matching=NativeJobMatching.search(s,farmId,skill,preferredPlace,available,matchingConsent)
  Text(when(matching.status){"consent_required"->"Consentement nécessaire.";"invalid"->"Critères incomplets.";else->if(matching.rows.isEmpty())"Aucune correspondance. Modifiez vos critères ou renoncez." else "Correspondances locales, décision humaine."})
  matching.rows.forEach{x->Text(x.title+" · "+x.location+" · "+x.remaining+" place(s) · "+x.reasons.joinToString(" ; "))}
  Text("Aucun classement de personnes, aucune candidature ni transmission automatique.")
  s.nativeJobs.filter{it.farmId==farmId}.forEach{j->
   Text(j.title+" · "+j.slots+" places · "+(if(j.closed)"Clôturée" else "Brouillon local"))
   if(!j.closed){Button(enabled=enabled&&consent,onClick={submit(FarmCommand(id(),"employment.apply",farmId,id(),plotId=j.id,name=alias,date=date,reference=ref,structure="consented"));consent=false}){Text("Consigner une candidature")}
    s.nativeApplications.filter{it.farmId==farmId&&it.jobId==j.id}.forEach{x->Text(x.alias+" · "+x.status+(x.appealDate?.let{" · recours le "+it}?:""));if(x.status=="declined"&&x.appealDate==null)OutlinedButton(enabled=enabled&&consent,onClick={submit(FarmCommand(id(),"employment.appeal",farmId,x.id,date=date,reference=ref,structure="consented",expectedVersion=x.version));consent=false}){Text("Demander un réexamen local")};if(x.status=="draft_local")listOf("shortlisted" to "Présélectionner","declined" to "Refuser").forEach{(v,l)->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"employment.review",farmId,x.id,type=v,date=date,reference=ref,expectedVersion=x.version))}){Text(l)}}}
    OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"employment.close",farmId,j.id,date=date,reference=ref,expectedVersion=j.version))}){Text("Clôturer l'offre locale")}
   }
  }
 }
}
