package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeCoopVotePanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var title by rememberSaveable{mutableStateOf("")};var date by rememberSaveable{mutableStateOf("")};var quorum by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")};var choice by rememberSaveable{mutableStateOf("yes")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Scrutins coopératifs locaux",style=MaterialTheme.typography.titleLarge);Text("Vote nominatif déclaré, non officiel ; aucun scrutin secret ni transfert de fonds.")
  OutlinedTextField(title,{title=it.take(120)},label={Text("Objet du scrutin")});OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")});OutlinedTextField(quorum,{quorum=it.take(5)},label={Text("Quorum en membres")});OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence / procès-verbal déclaré")})
  listOf("yes" to "Oui","no" to "Non","abstain" to "Abstention").forEach{(v,l)->OutlinedButton(onClick={choice=v}){Text((if(choice==v)"✓ " else "")+l)}}
  s.nativeGroups.filter{it.farmId==farmId}.forEach{g->Text(g.name);Button(enabled=enabled,onClick={submit(FarmCommand(id(),"coopvote.create",farmId,id(),plotId=g.id,date=date,name=title,reference=ref,studioValue=quorum.toLongOrNull()?:0))}){Text("Ouvrir un scrutin")}}
  s.coopVotes.filter{it.farmId==farmId}.forEach{v->
   Text(v.title+" · "+v.ballots.size+"/"+v.quorum+" quorum · "+(v.closeDate?:"Ouvert"))
   Text("Oui "+v.ballots.count{it.choice=="yes"}+" · Non "+v.ballots.count{it.choice=="no"}+" · Abstention "+v.ballots.count{it.choice=="abstain"})
   if(v.closeDate==null){
    s.nativeMembers.filter{it.farmId==farmId&&it.active&&it.id in v.electorate&&v.ballots.none{b->b.memberId==it.id}}.forEach{m->OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"coopvote.cast",farmId,v.id,plotId=m.id,date=date,reference=ref,type=choice,expectedVersion=v.version))}){Text("Consigner le vote de "+m.alias)}}
    Button(enabled=enabled&&v.ballots.size.toLong()>=v.quorum,onClick={submit(FarmCommand(id(),"coopvote.close",farmId,v.id,date=date,reference=ref,expectedVersion=v.version))}){Text("Clôturer le scrutin")}
   }else Text("PV déclaré : "+v.closeReference)
  }
 }
}
