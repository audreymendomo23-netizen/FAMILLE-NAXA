package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeLabProtocolPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var title by rememberSaveable{mutableStateOf("")};var metric by rememberSaveable{mutableStateOf("")};var unit by rememberSaveable{mutableStateOf("g")};var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var sample by rememberSaveable{mutableStateOf("")};var value by rememberSaveable{mutableStateOf("")};var arm by rememberSaveable{mutableStateOf("control")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Laboratoire — protocole comparatif",style=MaterialTheme.typography.titleLarge);Text("Mesures locales déclarées ; deux échantillons distincts par bras avant clôture. Pas de validation scientifique ni effet sur le cycle.")
  OutlinedTextField(title,{title=it.take(120)},label={Text("Titre du protocole")});OutlinedTextField(metric,{metric=it.take(120)},label={Text("Mesure suivie")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence")})
  listOf("g","ml","piece").forEach{u->OutlinedButton(onClick={unit=u}){Text((if(unit==u)"✓ " else "")+u)}}
  s.cycles.filter{it.farmId==farmId&&it.end==null}.forEach{x->Button(enabled=enabled,onClick={submit(FarmCommand(id(),"labprotocol.create",farmId,id(),cycleId=x.id,name=title,crop=metric,unit=unit,date=date,reference=ref))}){Text("Créer le protocole pour "+x.crop)}}
  OutlinedTextField(sample,{sample=it.take(120)},label={Text("Identifiant échantillon")});OutlinedTextField(value,{value=it.take(16)},label={Text("Valeur mesurée entière")})
  listOf("control" to "Témoin","variant" to "Variante").forEach{(v,l)->OutlinedButton(onClick={arm=v}){Text((if(arm==v)"✓ " else "")+l)}}
  s.nativeProtocols.filter{it.farmId==farmId}.forEach{p->
   Text(p.title+" · "+p.metric+" ("+p.unit+") · "+p.status)
   fun send(kind:String){submit(FarmCommand(id(),kind,farmId,p.id,date=date,reference=ref,expectedVersion=p.version,name=sample,type=arm,studioValue=value.toLongOrNull()?:-1))}
   when(p.status){"draft"->Button(enabled=enabled,onClick={send("labprotocol.start")}){Text("Démarrer")}
    "paused"->Button(enabled=enabled,onClick={send("labprotocol.resume")}){Text("Reprendre")}
    "running"->{Button(enabled=enabled,onClick={send("labprotocol.measure")}){Text("Consigner la mesure")};OutlinedButton(enabled=enabled,onClick={send("labprotocol.pause")}){Text("Suspendre")};OutlinedButton(enabled=enabled&&listOf("control","variant").all{a->p.measures.count{it.arm==a}>=2},onClick={send("labprotocol.close")}){Text("Clôturer")}}
   }
   if(p.status=="closed")s.cycles.filter{it.farmId==farmId&&it.end==null}.forEach{cy->
    if(s.nativeLabProposals.none{it.farmId==farmId&&it.protocolId==p.id&&it.cycleId==cy.id})OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"exchange.labProposal",farmId,id(),plotId=p.id,cycleId=cy.id,name=title,date=date,reference=ref,structure="confirmed"))}){Text("Préparer une proposition à examiner pour "+cy.crop)}
   }
   s.nativeLabProposals.filter{it.farmId==farmId&&it.protocolId==p.id}.forEach{Text(it.note+" · "+it.reference+" · brouillon, sans effet sur la production")}
   listOf("control","variant").forEach{a->val rows=p.measures.filter{it.arm==a};Text(a+" · "+rows.size+" mesures"+(if(rows.isNotEmpty())" · moyenne indicative "+rows.map{it.value.toDouble()}.average()+" "+p.unit else ""))}
  }
 }
}
