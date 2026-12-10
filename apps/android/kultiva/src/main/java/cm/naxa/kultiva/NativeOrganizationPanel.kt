package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
private fun orgId()=UUID.randomUUID().toString()
@Composable fun NativeOrganizationPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var name by rememberSaveable{mutableStateOf("")}
 var amount by rememberSaveable{mutableStateOf("")}
 var ref by rememberSaveable{mutableStateOf("")}
 var start by rememberSaveable{mutableStateOf(java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(java.util.Date()))}
 var end by rememberSaveable{mutableStateOf(start)}
 var quoteIds by remember(farmId){mutableStateOf(setOf<String>())}
 val n=amount.toLongOrNull()?:-1L
 Column(verticalArrangement=Arrangement.spacedBy(4.dp)){
  Text("Coopératives et équipements",style=MaterialTheme.typography.titleLarge)
  Text("Déclarations locales : ni adhésion officielle, ni réservation externe, ni paiement confirmé.")
  OutlinedTextField(name,{name=it.take(120)},label={Text("Nom, alias ou objet")})
  OutlinedTextField(amount,{amount=it.take(16)},label={Text("Capacité ou montant FCFA")})
  OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence ou motif")})
  OutlinedTextField(start,{start=it.take(10)},label={Text("Date / début / échéance")})
  OutlinedTextField(end,{end=it.take(10)},label={Text("Fin de réservation")})
  Button(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.group.create",farmId,orgId(),name=name,studioValue=n))}){Text("Créer une coopérative")}
  s.nativeGroups.filter{it.farmId==farmId}.forEach{g->
   Text(g.name+" · "+s.nativeMembers.count{it.farmId==farmId&&it.groupId==g.id&&it.active}+"/"+g.capacity+" actifs · "+NativeOrganization.pledged(s,farmId,g.id)+" FCFA engagés")
   Button(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.member.add",farmId,orgId(),plotId=g.id,name=name,reference=ref))}){Text("Ajouter un membre")}
   s.nativeMembers.filter{it.farmId==farmId&&it.groupId==g.id}.forEach{m->
    Text(m.alias+" · "+(if(m.active)"Actif" else "Suspendu"))
    OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(orgId(),if(m.active)"org.member.suspend" else "org.member.restore",farmId,m.id,date=start,reference=ref,expectedVersion=m.version))}){Text(if(m.active)"Suspendre" else "Réactiver")}
    if(m.active)Button(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.pledge.create",farmId,orgId(),plotId=m.id,name=name,date=start,studioValue=n))}){Text("Prévoir une cotisation")}
   }
  }
  NativeCoopVotePanel(s,farmId,enabled,submit)
  s.nativePledges.filter{it.farmId==farmId}.forEach{p->Text(p.purpose+" · "+p.amountXaf+" FCFA · "+(if(p.status=="pledged")"Paiement non vérifié" else "Annulé"));if(p.status=="pledged")OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.pledge.cancel",farmId,p.id,date=start,reference=ref,expectedVersion=p.version))}){Text("Annuler l’engagement")}}
  Button(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.equipment.create",farmId,orgId(),name=name,reference=ref))}){Text("Ajouter un équipement")}
  s.nativeEquipment.filter{it.farmId==farmId}.forEach{e->
   Text(e.name+" · "+(if(e.maintenance)"Maintenance" else "Disponible")+" · "+(e.rateXaf?.let{it.toString()+" FCFA / réservation"}?:"Tarif non renseigné"))
   if(!e.maintenance){OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.equipment.rate",farmId,e.id,reference=ref,studioValue=n,expectedVersion=e.version))}){Text("Définir le tarif fixe")};if(e.rateXaf!=null)Row{Checkbox(e.id in quoteIds,{checked->quoteIds=if(checked)quoteIds+e.id else quoteIds-e.id});Text("Inclure dans le devis groupé")}}
   if(!e.maintenance)Button(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.equipment.reserve",farmId,orgId(),plotId=e.id,name=name,date=start,crop=end))}){Text("Réserver")}
   OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(orgId(),if(e.maintenance)"org.equipment.release" else "org.equipment.hold",farmId,e.id,reference=ref,expectedVersion=e.version))}){Text(if(e.maintenance)"Fin de maintenance" else "Mettre en maintenance")}
   s.nativeBookings.filter{it.farmId==farmId&&it.equipmentId==e.id}.forEach{r->
    Text(r.alias+" · "+r.start+" → "+r.end+" · "+r.status+" · "+(r.quotedXaf?.let{it.toString()+" FCFA déclarés"}?:"Tarif non renseigné"))
    if(r.status=="reserved"){OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.equipment.complete",farmId,r.id,reference=ref,expectedVersion=r.version))}){Text("Déclarer le retour")};OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(orgId(),"org.equipment.cancel",farmId,r.id,reference=ref,expectedVersion=r.version))}){Text("Annuler la réservation")}}
   }
  }
  Button(enabled=enabled&&quoteIds.size in 2..20,onClick={submit(FarmCommand(orgId(),"org.equipment.groupQuote",farmId,orgId(),lotId=quoteIds.sorted().joinToString(","),name=name,date=start,crop=end,reference=ref,structure="confirmed"));quoteIds=emptySet()}){Text("Confirmer le brouillon de devis groupé")}
  s.nativeRentalQuotes.filter{it.farmId==farmId}.forEach{Text(it.reference+" · "+it.lines.size+" équipements · "+it.totalXaf+" FCFA · brouillon non réservé")}
 }
}
