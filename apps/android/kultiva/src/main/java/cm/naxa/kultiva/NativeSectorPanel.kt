package cm.naxa.kultiva
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.util.UUID
private fun sectorId()=UUID.randomUUID().toString()
@Composable fun NativeSectorPanel(s:FarmState,farmId:String,enabled:Boolean,submit:(FarmCommand)->Unit){
 if(s.farms.none{it.id==farmId})return
 var name by rememberSaveable{mutableStateOf("")}
 var species by rememberSaveable{mutableStateOf("")}
 var quantity by rememberSaveable{mutableStateOf("")}
 var reference by rememberSaveable{mutableStateOf("")}
 var date by rememberSaveable{mutableStateOf(java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(java.util.Date()))}
 var herdType by rememberSaveable{mutableStateOf("birth")}
 var fishType by rememberSaveable{mutableStateOf("mortality")}
 var financeType by rememberSaveable{mutableStateOf("expense")}
 val q=quantity.toLongOrNull()?:-1L
 Column(verticalArrangement=Arrangement.spacedBy(4.dp)){
 Text("Élevage, pisciculture et finances",style=MaterialTheme.typography.titleLarge)
 Text("Registres locaux déclaratifs ; aucun paiement ni diagnostic.")
 OutlinedTextField(name,{name=it.take(120)},label={Text("Nom du cheptel ou bassin")})
 OutlinedTextField(species,{species=it.take(120)},label={Text("Espèce")})
 OutlinedTextField(quantity,{quantity=it.take(16)},label={Text("Quantité / surface / montant FCFA")})
 OutlinedTextField(date,{date=it.take(10)},label={Text("Date AAAA-MM-JJ")})
 OutlinedTextField(reference,{reference=it.take(120)},label={Text("Observation ou référence")})
 Button(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.herd.create",farmId,sectorId(),name=name,crop=species,date=date,studioValue=q))}){Text("Créer un cheptel")}
 listOf("birth" to "Naissance","arrival" to "Entrée","death" to "Mortalité","departure" to "Sortie","feed" to "Alimentation (g)","weight" to "Pesée (g)","vaccination" to "Vaccination déclarée","health_observation" to "Observation (1)").forEach{(v,l)->OutlinedButton(onClick={herdType=v}){Text((if(herdType==v)"✓ " else "")+l)}}
 s.nativeHerds.filter{it.farmId==farmId}.forEach{h->Text(h.name+" · "+h.count+" animaux");Button(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.herd.event",farmId,h.id,date=date,type=herdType,reference=reference,studioValue=q,expectedVersion=h.version))}){Text("Consigner événement du cheptel")}}
 Button(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.pond.create",farmId,sectorId(),name=name,areaM2=q))}){Text("Créer un bassin")}
 s.nativePonds.filter{it.farmId==farmId}.forEach{p->Text(p.name+" · "+p.areaM2+" m²");if(s.nativeFish.none{it.pondId==p.id&&it.farmId==farmId&&it.end==null})Button(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.fish.create",farmId,sectorId(),plotId=p.id,crop=species,date=date,studioValue=q))}){Text("Ouvrir cycle piscicole")}}
 listOf("mortality" to "Mortalité","harvest" to "Récolte","feed" to "Alimentation (g)","weight" to "Pesée (g)","water_observation" to "Observation eau (1)").forEach{(v,l)->OutlinedButton(onClick={fishType=v}){Text((if(fishType==v)"✓ " else "")+l)}}
 s.nativeFish.filter{it.farmId==farmId}.forEach{f->Text(f.species+" · "+f.count+" poissons · "+(f.end?:"Actif"));if(f.end==null){Button(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.fish.event",farmId,f.id,date=date,type=fishType,reference=reference,studioValue=q,expectedVersion=f.version))}){Text("Consigner événement piscicole")};if(f.count==0L)Button(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.fish.close",farmId,f.id,date=date,expectedVersion=f.version))}){Text("Clôturer le cycle")}}}
 s.nativeSectorEvents.filter{it.farmId==farmId}.takeLast(10).forEach{Text(it.date+" · "+it.type+" · "+it.quantity+" · "+it.note)}
 NativeFieldPanel(s,farmId,enabled,submit)
 NativeHerdSafetyPanel(s,farmId,enabled,submit)
 NativeWorkforcePanel(s,farmId,enabled,submit)
 NativeEmploymentPanel(s,farmId,enabled,submit)
 NativeOrganizationPanel(s,farmId,enabled,submit)
 NativeFactoryPanel(s,farmId,enabled,submit)
 NativeLogisticsPanel(s,farmId,enabled,submit)
 val canonical=NativeCanonical.preflight(s,farmId)
 Text(if(canonical==null)"Journal métier non compatible" else canonical.commands.size.toString()+" opérations préparables · "+canonical.unsupported.size+" non prises en charge · "+(if(canonical.ready)"site distant à raccorder" else "transmission partielle interdite"))
 Text("Session collaborative : fournisseur d’identité non raccordé sur cet appareil. Aucun transfert automatique.")
 Text("Finance déclarative",style=MaterialTheme.typography.titleMedium)
 Text("Journal local : "+s.outbox.count{it.farmId==farmId&&it.kind.startsWith("sector.finance.")}+" événements financiers · aucun raccordement distant authentifié.")
 listOf("expense" to "Dépense","income" to "Recette","budget" to "Budget","receivable" to "Créance","payable" to "Dette").forEach{(v,l)->OutlinedButton(onClick={financeType=v}){Text((if(financeType==v)"✓ " else "")+l)}}
 Button(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.finance.record",farmId,sectorId(),date=date,type=financeType,reference=reference,studioValue=q))}){Text("Enregistrer déclaration financière")}
 NativeSectors.financeTotals(s,farmId).forEach{(k,v)->Text(k+" : "+v+" FCFA")}
 s.nativeFinance.filter{it.farmId==farmId}.forEach{f->Text(f.date+" · "+f.nature+" · "+f.amountXaf+" FCFA · "+(if(f.locked)"Figé" else "Déclaré"));if(!f.locked)OutlinedButton(enabled=enabled,onClick={submit(FarmCommand(sectorId(),"sector.finance.lock",farmId,f.id,date=date,reference=reference,expectedVersion=f.version))}){Text("Figer la déclaration")}}
 }
}
