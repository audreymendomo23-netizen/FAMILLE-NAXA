package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeCareFlowPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var proof by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var until by rememberSaveable{mutableStateOf("")};var confirm by rememberSaveable{mutableStateOf(false)};var action by rememberSaveable{mutableStateOf("observe")}
 var date by rememberSaveable{mutableStateOf("")};var note by rememberSaveable{mutableStateOf("")};var severity by rememberSaveable{mutableStateOf("")};var outcome by rememberSaveable{mutableStateOf("referred")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Doctor — suivi et clôture",style=MaterialTheme.typography.titleLarge);Text("Suivi déclaré, sans diagnostic ni guérison certifiée.")
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date du suivi")});OutlinedTextField(note,{note=it.take(120)},label={Text("Observation ou référence")});OutlinedTextField(severity,{severity=it.take(1)},label={Text("Intensité 0–5")})
  listOf("improved_declared" to "Amélioration déclarée","referred" to "Orienté vers un expert","stopped" to "Suivi arrêté").forEach{(v,l)->OutlinedButton(onClick={outcome=v}){Text((if(outcome==v)"✓ " else "")+l)}}
  OutlinedTextField(proof,{proof=it.take(120)},label={Text("Alias de preuve / motif (sans fichier)")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence prévention")});OutlinedTextField(until,{until=it.take(10)},label={Text("Échéance prévention")});Row{Checkbox(confirm,{confirm=it});Text("Consentement déclaré")}
  listOf("observe" to "Observer","contact_expert" to "Contacter un expert","review_document" to "Consulter un document").forEach{(v,l)->OutlinedButton(onClick={action=v}){Text((if(action==v)"✓ " else "")+l)}}
  Text("Surveillance régionale locale · 30 jours · seuil 3 exploitations · aucun envoi")
  val regions=NativeSurveillance.regional(s,java.time.LocalDate.now().toString());if(regions.isEmpty())Text("Aucune région ne franchit le seuil de confidentialité.");regions.forEach{Text(it+" · 3+ exploitations déclarantes · diagnostic non vérifié")}
  s.nativeCare.filter{it.farmId==farmId}.forEach{x->
   val closed=s.nativeCareClosures.find{it.farmId==farmId&&it.caseId==x.id};val rows=s.nativeCareFollowups.filter{it.farmId==farmId&&it.caseId==x.id}
   Text(x.subject+" · "+(closed?.outcome?:"Ouvert"))
   rows.forEach{Text(it.date+" · "+it.severity+"/5 · "+it.note)}
   if(closed==null&&rows.lastOrNull()?.let{it.severity>=4||(rows.size>=2&&it.severity>rows[rows.size-2].severity)}==true)Text("Aggravation ou intensité élevée déclarée : solliciter un spécialiste qualifié.")
   NativeSurveillancePanel(s,x,closed!=null,date,enabled,submit)
   val links=s.nativeHealthLinks.filter{it.farmId==farmId&&it.caseId==x.id}
   links.forEach{l->Text(l.kind+" · "+l.note+" · "+l.date+(if(l.kind=="prevention")" · "+NativeProduction.preventionStatus(s,l,date) else ""));if(l.kind=="prevention"&&NativeProduction.preventionStatus(s,l,date)!="completed_declared")OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.preventionDone",farmId,id(),lotId=l.id,name=proof,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Terminer la prévention")}}
   OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.prevention",farmId,id(),plotId=x.id,name=proof,date=date,crop=until,reference=ref,type=action,structure="confirmed"));confirm=false}){Text("Planifier une prévention")}
   if(closed==null)rows.filter{e->links.none{it.kind=="careEvidence"&&it.targetId==e.id}}.forEach{e->OutlinedButton(enabled=enabled&&confirm,onClick={submit(FarmCommand(id(),"production.careEvidence",farmId,id(),plotId=x.id,lotId=e.id,name=proof,date=date,reference=ref,structure="confirmed"));confirm=false}){Text("Documenter le suivi "+e.date)}}
   if(closed==null){Button(enabled=enabled,onClick={submit(FarmCommand(id(),"careflow.followup",farmId,id(),plotId=x.id,date=date,reference=note,studioValue=severity.toLongOrNull()?:-1))}){Text("Consigner le suivi")}
    OutlinedButton(enabled=enabled&&rows.isNotEmpty(),onClick={submit(FarmCommand(id(),"careflow.close",farmId,id(),plotId=x.id,date=date,reference=note,type=outcome))}){Text("Clôturer le dossier")}}
   else Text("Clôture déclarée, guérison non vérifiée.")
  }
 }
}

@Composable private fun NativeSurveillancePanel(s:FarmState,x:NativeCare,closed:Boolean,date:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var region by rememberSaveable(x.id){mutableStateOf("Centre")};var ref by rememberSaveable(x.id){mutableStateOf("")};var first by rememberSaveable(x.id){mutableStateOf("")};var second by rememberSaveable(x.id){mutableStateOf("")};var consent by rememberSaveable(x.id){mutableStateOf(false)}
 val rows=NativeSurveillance.rows(s,x.farmId,x.id);val focus=NativeSurveillance.focus(rows)
 val obs=s.nativeCareFollowups.filter{it.farmId==x.farmId&&it.caseId==x.id}
 fun command(action:String,lot:String="",offer:String="",name:String=first,other:String=second){val id=UUID.randomUUID().toString();submit(FarmCommand(id,"careflow.surveillance",x.farmId,id,plotId=x.id,lotId=lot,offerId=offer,name=name,buyerAlias=other,date=date,reference=ref,type=action,structure="confirmed",careSpread=if(consent)"consented" else "unknown",expectedVersion=rows.size));consent=false}
 Text("Surveillance et preuves déclarées · aucun diagnostic")
 rows.forEach{Text(it.date+" · "+it.action+" · "+it.reference+(if(it.action=="comparison")" · variation "+((it.afterSeverity?:0)-(it.beforeSeverity?:0))+"/5 · images non conservées" else ""))}
 if(!closed||focus?.action=="focus"){
  OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence unique de surveillance")});Row{Checkbox(consent,{consent=it});Text("Confirmer / consentir")}
  if(focus?.action=="focus")OutlinedButton(enabled=enabled&&consent,onClick={command("revoke")}){Text("Retirer le consentement régional")}
  if(!closed){
   if(focus?.action!="focus"){
    NativeSurveillance.regions.forEach{r->OutlinedButton(onClick={region=r}){Text((if(region==r)"✓ " else "")+r)}}
    OutlinedButton(enabled=enabled&&consent,onClick={command("focus",name=region)}){Text("Déclarer un foyer régional (sans GPS)")}
   }
   OutlinedTextField(first,{first=it.take(120)},label={Text("Alias preuve avant / motif / preuve")});OutlinedTextField(second,{second=it.take(120)},label={Text("Alias preuve après (sans fichier)")})
   for(before in obs)for(after in obs.filter{it.date>before.date})OutlinedButton(enabled=enabled&&consent,onClick={command("comparison",before.id,after.id)}){Text("Comparer "+before.date+" → "+after.date)}
   obs.forEach{e->OutlinedButton(enabled=enabled&&consent,onClick={command("escalation",e.id)}){Text("Préparer escalade (non envoyée) · "+e.date)}}
   s.nativeHealthLinks.filter{it.farmId==x.farmId&&it.caseId==x.id&&it.kind=="prevention"&&NativeProduction.preventionStatus(s,it,date)=="completed_declared"}.forEach{p->obs.forEach{e->OutlinedButton(enabled=enabled&&consent,onClick={command("intervention",p.id,e.id)}){Text("Rapprocher action "+p.reference+" et suivi "+e.date)}}}
   s.nativeCare.filter{it.farmId==x.farmId&&it.cycleId==x.cycleId&&it.date<x.date&&s.nativeCareClosures.any{z->z.farmId==x.farmId&&z.caseId==it.id&&z.date<=x.date}}.forEach{old->OutlinedButton(enabled=enabled&&consent,onClick={command("recurrence",old.id)}){Text("Récidive possible · "+old.subject+" · "+old.date)}}
  }
 }
}
