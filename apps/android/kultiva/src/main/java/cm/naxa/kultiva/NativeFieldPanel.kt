package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.unit.dp
import java.util.UUID
@Composable fun NativeFieldPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 var tag by rememberSaveable{mutableStateOf("")};var date by rememberSaveable{mutableStateOf("")};var ref by rememberSaveable{mutableStateOf("")}
 var ph by rememberSaveable{mutableStateOf("")};var temp by rememberSaveable{mutableStateOf("")};var oxygen by rememberSaveable{mutableStateOf("")};var check by rememberSaveable{mutableStateOf("observation")}
 fun id()=UUID.randomUUID().toString()
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text("Suivi individuel et qualité de l'eau",style=MaterialTheme.typography.titleLarge)
  Text("Observations déclarées, aucun diagnostic ni seuil biologique validé.")
  OutlinedTextField(tag,{tag=it.take(120)},label={Text("Identifiant animal")})
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")})
  OutlinedTextField(ref,{ref=it.take(120)},label={Text("Référence de mesure ou observation")})
  listOf("observation" to "Observation","quarantine" to "Observation de quarantaine","reproduction" to "Reproduction","veterinary_review" to "Avis vétérinaire déclaré").forEach{(v,l)->OutlinedButton(onClick={check=v}){Text((if(check==v)"✓ " else "")+l)}}
  s.nativeHerds.filter{it.farmId==farmId}.forEach{h->
   Text(h.name+" · "+h.count+" animaux · "+s.nativeAnimals.count{it.farmId==farmId&&it.herdId==h.id&&it.status=="registered"}+" identifiés")
   Button(enabled=enabled,onClick={submit(FarmCommand(id(),"field.animal",farmId,id(),plotId=h.id,name=tag,date=date))}){Text("Identifier un animal")}
   s.nativeAnimals.filter{it.farmId==farmId&&it.herdId==h.id}.forEach{x->
    Text(x.tag+" · "+x.status)
    if(x.status=="registered"){
     OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"field.animalCheck",farmId,id(),plotId=x.id,date=date,type=check,reference=ref))}){Text("Consigner une observation")}
     OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(id(),"field.animalExit",farmId,x.id,date=date,type="death",reference=ref,expectedVersion=x.version,studioValue=h.version.toLong()))}){Text("Déclarer une mortalité individuelle")}
     OutlinedButton(enabled=enabled&&!NativeHerdSafety.blocked(s,farmId,h.id,date),onClick={submit(FarmCommand(id(),"field.animalExit",farmId,x.id,date=date,type="departure",reference=ref,expectedVersion=x.version,studioValue=h.version.toLong()))}){Text("Déclarer une sortie individuelle")}
    }
    s.nativeAnimalChecks.filter{it.farmId==farmId&&it.animalId==x.id}.forEach{Text(it.date+" · "+it.type+" · "+it.reference)}
   }
  }
  Text("Mesures piscicoles",style=MaterialTheme.typography.titleLarge)
  OutlinedTextField(ph,{ph=it.take(5)},label={Text("pH en centièmes (700 = 7,00)")})
  OutlinedTextField(temp,{temp=it.take(5)},label={Text("Température en dixièmes °C")})
  OutlinedTextField(oxygen,{oxygen=it.take(6)},label={Text("Oxygène en millièmes mg/L")})
  s.nativeFish.filter{it.farmId==farmId}.forEach{f->
   Text(f.species+" · "+(f.end?:"Actif"))
   if(f.end==null)Button(enabled=enabled,onClick={submit(FarmCommand(id(),"field.water",farmId,id(),cycleId=f.id,date=date,reference=ref,studioValue=ph.toLongOrNull()?:-1,studioSecond=temp.toLongOrNull()?:Long.MIN_VALUE,quantity=oxygen.toLongOrNull()))}){Text("Consigner la mesure d’eau")}
   s.nativePondChecks.filter{it.farmId==farmId&&it.cycleId==f.id}.forEach{x->Text(x.date+" · pH "+x.phHundredths/100.0+" · "+x.temperatureDeciC/10.0+" °C · "+x.oxygenMilli/1000.0+" mg/L")}
   NativeField.pondTrend(s,farmId,f.id)?.let{x->if(x.count>=2)Text("Variation déclarée : pH "+(x.phDelta?:0)/100.0+" · température "+(x.temperatureDelta?:0)/10.0+" °C · oxygène "+(x.oxygenDelta?:0)/1000.0+" mg/L")}
  }
 }
}
